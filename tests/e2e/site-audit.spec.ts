import { devices, expect, test } from "@playwright/test";
import { acceptCookies } from "./helpers";

const pages = ["/", "/services", "/formations", "/logiciels", "/contact", "/connexion", "/inscription"];
const authPages = ["/connexion", "/inscription"];

test("pages publiques à 360, 390 et 1440 px, en français clair et en anglais sombre", async ({ browser, baseURL }) => {
  test.setTimeout(180_000);
  for (const width of [360, 390, 1440]) {
    for (const [locale, theme] of [["fr", "light"], ["en", "dark"]] as const) {
      const context = await browser.newContext({
        ...(width < 768 ? devices["Pixel 7"] : {}),
        baseURL, viewport: { width, height: 850 }, locale, colorScheme: theme,
        reducedMotion: "reduce",
      });
      try {
        const page = await context.newPage();
        await acceptCookies(page);
        for (const route of pages) {
          expect((await page.goto(route))?.status(), `${locale} ${width} ${route}`).toBe(200);
          await expect(page.locator("html")).toHaveAttribute("lang", locale);
          await expect(page.locator("main h1")).toBeVisible();
          expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), route).toBeLessThanOrEqual(1);
          if (route === "/services" && width === 1440) {
            const track = page.locator(".jp-svc-index-track");
            await expect(track.getByRole("link")).toHaveCount(7);
            expect(await track.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
            await expect(track.getByRole("link").last()).toBeInViewport();
          }
          if (authPages.includes(route)) {
            const legal = page.getByRole("navigation", { name: /Informations et aide|Account policies and help/ });
            await expect(legal.getByRole("link")).toHaveCount(4);
            const form = page.locator(".jp-auth-fields form");
            await expect(form.getByRole("button", { name: /Se connecter|Connexion|Sign in|Créer mon compte|Create.*account/i }).last()).toBeVisible();
            const [color, background] = await page.locator(".jp-auth-card").evaluate(card => {
              const canvas = document.createElement("canvas");
              canvas.width = canvas.height = 1;
              const ctx = canvas.getContext("2d")!;
              const rgb = (color: string) => {
                ctx.clearRect(0, 0, 1, 1);
                ctx.fillStyle = color;
                ctx.fillRect(0, 0, 1, 1);
                return Array.from(ctx.getImageData(0, 0, 1, 1).data).slice(0, 3);
              };
              return [rgb(getComputedStyle(card.querySelector("h1")!).color), rgb(getComputedStyle(card).backgroundColor)];
            });
            const luminance = (channels: number[]) => channels
              .map((channel) => channel / 255)
              .map((v) => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)
              .reduce((sum, c, i) => sum + c * ([.2126, .7152, .0722][i] ?? 0), 0);
            const foreground = luminance(color);
            const surface = luminance(background);
            expect((Math.max(foreground, surface) + .05) / (Math.min(foreground, surface) + .05), `Contraste titre ${route} ${theme}`).toBeGreaterThanOrEqual(4.5);
          }
        }
      } finally {
        await context.close();
      }
    }
  }
});

test("agrandissement à 200 % : champs, titres et liens restent accessibles", async ({ page }) => {
  test.setTimeout(120_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await acceptCookies(page);
  for (const width of [360, 720, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    for (const route of pages) {
      await page.goto(route);
      await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
      await expect(page.locator("main h1")).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${route} à ${width} px`).toBeLessThanOrEqual(1);
      if (authPages.includes(route)) {
        const submit = page.locator(".jp-auth-fields button[type=submit]");
        await submit.focus();
        await expect(submit).toBeFocused();
        const box = await submit.boundingBox();
        expect(box!.x).toBeGreaterThanOrEqual(0);
        expect(box!.x + box!.width).toBeLessThanOrEqual(width + 1);
        await expect(page.getByRole("navigation", { name: "Informations et aide sur le compte" }).getByRole("link")).toHaveCount(4);
      }
    }
  }
});

test("services vers devis, recherche clavier et tiroir après défilement", async ({ page }) => {
  await acceptCookies(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 600 });
  await page.goto("/services");
  const quote = page.locator(".jp-svc-hero").getByRole("link", { name: /Demander un devis/ });
  await quote.click();
  await expect(page).toHaveURL(url => url.pathname === "/contact" && url.searchParams.get("sujet") === "Demande de devis");
  await expect(page.locator("#sujet")).toHaveValue("Demande de devis");
  await page.getByRole("link", { name: "Accéder au formulaire" }).click();
  await expect(page).toHaveURL(/#formulaire-contact$/);
  await page.goto("/services");
  const index = page.getByRole("navigation", { name: "Aller à un service" });
  await expect(index.getByText(/Faites défiler/)).toBeVisible();
  await expect(index.getByRole("link")).toHaveCount(7);

  await page.evaluate(() => window.scrollTo(0, 1000));
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  const trigger = page.locator('button[aria-controls="mobile-drawer"]');
  await expect(trigger).toBeInViewport();
  await trigger.click();
  const drawer = page.locator("#mobile-drawer");
  await expect(drawer).toBeVisible();
  expect(Math.abs((await drawer.boundingBox())!.y)).toBeLessThanOrEqual(1);
  const scroll = drawer.getByTestId("mobile-navigation");
  expect(await scroll.evaluate(el => el.scrollHeight - el.clientHeight)).toBeGreaterThan(0);
  await scroll.evaluate(el => { el.scrollTop = el.scrollHeight; });
  expect(await scroll.evaluate(el => el.scrollTop)).toBeGreaterThan(0);
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();

  await page.getByRole("button", { name: /Recherche globale|Rechercher/ }).first().click();
  const search = page.getByRole("dialog").getByRole("combobox");
  await expect(search).toBeFocused();
  await search.fill("services");
  await expect(page.getByRole("option", { name: /Nos services/ })).toBeVisible();
});

test("les deux boutons de devis préremplissent un sujet dans la langue de la page", async ({ page, baseURL }) => {
  await acceptCookies(page);
  if (!baseURL) throw new Error("L’URL de test Playwright est requise.");
  for (const [locale, label, subject] of [
    ["fr", "Demander un devis", "Demande de devis"],
    ["en", "Request a quote", "Quote request"],
  ] as const) {
    await page.context().addCookies([{ name: "jp_locale", value: locale, url: baseURL }]);
    for (const section of [".jp-svc-hero", ".jp-svc-final-wrap"]) {
      await page.goto("/services");
      await expect(page.locator("html")).toHaveAttribute("lang", locale);
      const quote = page.locator(section).getByRole("link", { name: label });
      await expect(quote).toHaveAttribute("href", "/contact?sujet=" + encodeURIComponent(subject));
      await quote.click();
      await expect(page).toHaveURL(url => url.pathname === "/contact" && url.searchParams.get("sujet") === subject);
      await expect(page.locator("#sujet")).toHaveValue(subject);
    }
  }
});

test("Contact confirme l’enregistrement malgré une notification indisponible", async ({ page, baseURL }) => {
  const isolated = [
    "postgres://jp:jp_ci_password@127.0.0.1:5432/jpservices",
    "postgres://jp:jp_audit_local@127.0.0.1:5542/jp_audit",
  ].includes(process.env.DATABASE_URL ?? "");
  test.skip(!isolated || !/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(baseURL ?? ""), "Formulaire sur serveur et base éphémères uniquement");
  await acceptCookies(page);
  await page.goto("/contact");
  const form = page.locator(".jp-contact-form form");
  await form.locator("#nom").fill("Personne fictive");
  await form.locator("#email").fill("contact-test@example.test");
  await form.locator("#sujet").fill("Demande de devis fictive");
  await form.locator("#message").fill("Texte de démonstration exclusivement destiné à ce test.");
  await form.getByRole("button", { name: "Envoyer le message" }).click();
  const result = form.getByRole("status");
  await expect(result).toContainText("Votre message a bien été enregistré.");
  await expect(result).toContainText("L’envoi de la notification e-mail n’a pas été confirmé.");
});
