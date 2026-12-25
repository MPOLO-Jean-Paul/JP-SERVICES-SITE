import { expect, test } from "@playwright/test";
import { acceptCookies } from "./helpers";

test("la charte Motion Event utilise les vraies polices locales et conserve une navigation accessible", async ({ page }, testInfo) => {
  test.setTimeout(180_000);
  await acceptCookies(page);
  const fontRequests: string[] = [];
  page.on("request", request => { if (request.resourceType() === "font") fontRequests.push(request.url()); });
  for (const width of [320, 390, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const path of ["/", "/services", "/formations", "/logiciels", "/contact", "/connexion"]) {
      const res = await page.goto(path);
      expect(res?.status(), `${path} à ${width}px`).toBe(200);
      const headline = page.locator("h1").first();
      await expect(headline).toBeVisible();
      const assets = await headline.evaluate(async (element) => {
        const html = getComputedStyle(document.documentElement);
        const headingText = getComputedStyle(element).fontFamily;
        const bodyText = getComputedStyle(document.body).fontFamily;
        const marcellus = (html.getPropertyValue("--font-marcellus").trim().split(",")[0] ?? "").replace(/['"]/g, "");
        const hanken = (html.getPropertyValue("--font-hanken").trim().split(",")[0] ?? "").replace(/['"]/g, "");
        await document.fonts.ready;
        return {
          headingText, bodyText, marcellus, hanken,
          marcellusLoaded: document.fonts.check(`400 32px "${marcellus}"`, "École numérique"),
          hankenLoaded: document.fonts.check(`400 16px "${hanken}"`, "École numérique"),
          width: document.documentElement.scrollWidth,
        };
      });
      expect(assets.marcellus).not.toBe("");
      expect(assets.hanken).not.toBe("");
      expect(assets.headingText).toContain(assets.marcellus);
      expect(assets.bodyText).toContain(assets.hanken);
      expect(assets.marcellusLoaded).toBe(true);
      expect(assets.hankenLoaded).toBe(true);
      expect(assets.width).toBeLessThanOrEqual(width + 1);
      if (path === "/" && (width === 390 || width === 1440)) {
        await page.screenshot({ path: testInfo.outputPath(`jp-motion-accueil-${width}.png`), animations: "disabled" });
      }
    }
  }
  expect(fontRequests.some(url => /\/_next\/static\/media\/.+\.woff2/.test(url))).toBe(true);
  expect(fontRequests.every(url => new URL(url).origin === new URL(page.url()).origin)).toBe(true);
});

test("la navigation conserve les mouvements réduits et l'accès clavier à l'affichage mobile", async ({page}, testInfo) => {
  await acceptCookies(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const animation = await page.locator(".jp-page-enter").evaluate(el => getComputedStyle(el).animationName);
  expect(animation).toBe("none");
  const trigger = page.locator('button[aria-controls="mobile-drawer"]');
  await trigger.click();
  const drawer = page.locator("#mobile-drawer");
  await expect(drawer).toBeVisible();
  expect(await drawer.evaluate(el => getComputedStyle(el).animationName)).toBe("none");
  await page.screenshot({ path: testInfo.outputPath("jp-motion-menu-390.png"), animations: "disabled" });
  await page.keyboard.press("Escape");
  await expect(drawer).toHaveCount(0);
  await expect(trigger).toBeFocused();
});
