import { createHash } from "node:crypto";
import { expect, test } from "@playwright/test";
import { acceptCookies, testDatabase } from "./helpers";

test("CSP en observation : nonce par page, Google, récupération et Jitsi simulés", async ({ page, request }, info) => {
  const first = await request.get("/connexion");
  const second = await request.get("/connexion");
  const csp = first.headers()["content-security-policy-report-only"];
  if (!csp) throw new Error("En-tête CSP d’observation absent.");
  expect(csp).toContain("script-src-attr 'none'");
  expect(csp).toContain("object-src 'none'");
  expect(csp.split(";").find((directive) => directive.trimStart().startsWith("script-src "))).not.toContain("unsafe-inline");
  expect(first.headers()["content-security-policy"]).toBeUndefined();
  const nonce = csp.match(/'nonce-([^']+)'/)?.[1];
  expect(nonce).toBeTruthy();
  expect(second.headers()["content-security-policy-report-only"]).not.toContain(nonce!);
  expect(await first.text()).toContain(`nonce="${nonce}"`);

  const violations: string[] = [];
  await page.exposeFunction("trackCspViolation", (directive: string) => { violations.push(directive); });
  await page.addInitScript(() => {
    const track = window as Window & { trackCspViolation?: (directive: string) => Promise<void> };
    document.addEventListener("securitypolicyviolation", (event) => { void track.trackCspViolation?.(event.effectiveDirective); });
  });
  await page.route("https://accounts.google.com/gsi/client", (route) => route.fulfill({
    contentType: "application/javascript",
    body: `const fixtureStyle = document.createElement("style");
    fixtureStyle.id = "recette-google-style";
    fixtureStyle.nonce = document.currentScript.nonce;
    fixtureStyle.textContent = "#recette-google-style { display: none }";
    document.head.appendChild(fixtureStyle);
    window.google = { accounts: { id: {
      initialize() {},
      renderButton(element) {
        const frame = document.createElement("iframe");
        frame.title = "Google simulé";
        frame.width = "300";
        frame.height = "44";
        frame.src = "https://accounts.google.com/gsi/button";
        element.appendChild(frame);
      },
    } } };`,
  }));
  await page.route("https://accounts.google.com/gsi/button", (route) => route.fulfill({
    contentType: "text/html",
    body: '<button type="button">Continuer avec Google</button>',
  }));
  await acceptCookies(page);
  const login = await page.goto("/connexion");
  const documentCsp = login?.headers()["content-security-policy-report-only"] ?? "";
  const documentNonce = documentCsp.match(/'nonce-([^']+)'/)?.[1] ?? "";
  expect(documentNonce).toBeTruthy();
  await expect(page.frameLocator('iframe[title="Google simulé"]').getByRole("button")).toBeVisible();
  expect(await page.locator("#recette-google-style").evaluate((element) => (element as HTMLStyleElement).nonce)).toBe(documentNonce);
  const sonnerStyle = await page.waitForFunction(() =>
    Array.from(document.head.querySelectorAll("style"))
      .find((style) => style.textContent?.includes("[data-sonner-toaster]"))?.textContent,
  );
  const styleHash = createHash("sha256").update((await sonnerStyle.jsonValue()) ?? "").digest("base64");
  expect(documentCsp).toContain(`'sha256-${styleHash}'`);
  await page.screenshot({ path: info.outputPath("connexion-google-simule.png") });
  await page.setViewportSize({ width: 390, height: 844 });
  const recovery = page.getByRole("link", { name: /mot de passe oublié/i });
  await recovery.focus();
  await expect(recovery).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/mot-de-passe-oublie$/);
  await expect(page.getByLabel("Adresse e-mail")).toBeVisible();
  await page.screenshot({ path: info.outputPath("05-recuperation.png") });
  await page.getByLabel("Adresse e-mail").fill("inexistant@jp-services.test");
  await page.getByRole("button", { name: /Envoyer le code/i }).click();
  await expect(page).toHaveURL(/\/mot-de-passe\/reinitialiser/);
  const sql = testDatabase();
  try {
    const [session] = await sql`
      INSERT INTO live_sessions (titre, room_name, date_debut, acces, statut)
      VALUES ('Visioconférence de recette CSP', 'JPServicesRecetteCSP', NOW(), 'public', 'en_cours')
      RETURNING id
    `;
    if (!session) throw new Error("Session fictive introuvable.");
    try {
      await page.route("https://meet.jit.si/external_api.js", (route) => route.fulfill({
        contentType: "application/javascript",
        body: `window.JitsiMeetExternalAPI = class {
          constructor(domain, options) {
            this.frame = document.createElement("iframe");
            this.frame.title = "Jitsi simulé";
            this.frame.src = "https://" + domain + "/" + options.roomName;
            options.parentNode.appendChild(this.frame);
          }
          addListener() {}
          dispose() { this.frame.remove(); }
        };`,
      }));
      await page.route("https://meet.jit.si/JPServicesRecetteCSP", (route) => route.fulfill({
        contentType: "text/html",
        body: "<p>Salle de recette</p>",
      }));
      await page.goto(`/visio/${session.id}`);
      await expect(page.frameLocator('iframe[title="Jitsi simulé"]').getByText("Salle de recette")).toBeVisible();
    } finally {
      await sql`DELETE FROM live_sessions WHERE id = ${session.id}`;
    }
  } finally {
    await sql.end();
  }
  expect(violations.filter((directive) => /^(?:script-src|frame-src|form-action)/.test(directive))).toEqual([]);
});
