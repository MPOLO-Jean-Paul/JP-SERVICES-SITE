import { expect, test } from "@playwright/test";
import { acceptCookies } from "./helpers";

test("CSP en observation : nonce par page, bouton Google simulé et formulaire de récupération", async ({ page, request }, info) => {
  const first = await request.get("/connexion");
  const second = await request.get("/connexion");
  const csp = first.headers()["content-security-policy-report-only"];
  if (!csp) throw new Error("En-tête CSP d’observation absent.");
  expect(csp).toContain("script-src-attr 'none'");
  expect(csp).toContain("object-src 'none'");
  expect(csp.split(";").find((directive) => directive.startsWith("script-src "))).not.toContain("unsafe-inline");
  expect(first.headers()["content-security-policy"]).toBeUndefined();
  const nonce = csp.match(/'nonce-([^']+)'/)?.[1];
  expect(nonce).toBeTruthy();
  expect(second.headers()["content-security-policy-report-only"]).not.toContain(nonce!);
  expect(await first.text()).toContain(`nonce="${nonce}"`);

  await page.route("https://accounts.google.com/gsi/client", (route) => route.fulfill({
    contentType: "application/javascript",
    body: `window.google = { accounts: { id: {
      initialize() {},
      renderButton(element) {
        const frame = document.createElement("iframe");
        frame.title = "Google simulé";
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
  await page.goto("/connexion");
  await expect(page.frameLocator('iframe[title="Google simulé"]').getByRole("button")).toBeVisible();
  await page.getByRole("link", { name: /mot de passe oublié/i }).click();
  await expect(page.getByLabel("Adresse e-mail")).toBeVisible();
  await page.screenshot({ path: info.outputPath("05-recuperation.png") });
  await page.getByLabel("Adresse e-mail").fill("inexistant@jp-services.test");
  await page.getByRole("button", { name: /Envoyer le code/i }).click();
  await expect(page).toHaveURL(/\/mot-de-passe\/reinitialiser/);
});
