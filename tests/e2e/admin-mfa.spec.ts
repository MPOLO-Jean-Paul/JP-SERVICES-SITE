import { createHash } from "node:crypto";
import { expect, test } from "@playwright/test";
import { TOTP } from "otpauth";
import bcrypt from "bcryptjs";
import { acceptCookies, login, testDatabase } from "./helpers";

test("enrôlement réel, connexion au clavier et code de secours à usage unique sur mobile", async ({ page, browser }, info) => {
  const email = "mfa-admin@jp-services.test";
  const password = "Admin-Fictif-Recette-2026";
  const grant = process.env.JP_TEST_MFA_ENROLL_CODE;
  expect(grant).toMatch(/^[a-f0-9]{48}$/);
  const sql = testDatabase();
  const fingerprint = createHash("sha256").update(grant!).digest("hex");
  await sql`DELETE FROM users WHERE email = ${email}`;
  await sql`DELETE FROM admin_access_codes WHERE fingerprint = ${fingerprint}`;
  await sql`INSERT INTO users (email, mot_de_passe, role) VALUES (${email}, ${await bcrypt.hash(password, 12)}, 'admin')`;
  const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  try {
    await acceptCookies(page);
    await page.goto("/connexion");
    await expect(page.getByRole("button", { name: "Se connecter" })).toBeVisible();
    await page.screenshot({ path: info.outputPath("01-connexion.png") });
    await login(page, email, password, "/admin/connexion");
    await expect(page.getByLabel("Code d’enrôlement")).toBeVisible();
    await page.screenshot({ path: info.outputPath("02-enrolement.png") });
    expect((await page.context().cookies()).some((cookie) => cookie.name === "jp_session")).toBe(false);
    expect((await page.request.get("/admin/newsletter/export")).status()).toBe(403);
    await page.getByLabel("Code d’enrôlement").fill(grant!);
    await page.getByRole("button", { name: "Vérifier et continuer" }).click();
    const input = page.getByLabel("Code à six chiffres");
    await expect(input).toBeVisible();
    expect((await page.context().cookies()).some((cookie) => cookie.name === "jp_session")).toBe(false);

    const secret = await page.locator("main code").textContent();
    const backup = await page.locator("main ul.font-mono li").first().textContent();
    expect(backup).toMatch(/^[a-f0-9]{20}$/);
    const token = new TOTP({ secret: secret! }).generate();
    await input.fill(token);
    await input.press("Tab");
    const saved = page.getByRole("checkbox", { name: "J’ai conservé mes codes de secours" });
    await expect(saved).toBeFocused();
    await saved.press("Space");
    await saved.press("Tab");
    const submit = page.getByRole("button", { name: "Vérifier et continuer" });
    await expect(submit).toBeFocused();
    await submit.press("Enter");
    await expect(page).toHaveURL(/\/admin$/);

    const phone = await mobile.newPage();
    await acceptCookies(phone);
    await login(phone, email, password);
    const factor = phone.getByLabel("Code d’authentification ou de secours");
    await expect(factor).toBeVisible();
    await phone.screenshot({ path: info.outputPath("03-verification-mobile.png") });
    await factor.fill(token);
    await phone.getByRole("button", { name: "Vérifier et continuer" }).click();
    await expect(phone.locator("main").getByRole("alert")).toContainText("Code incorrect");
    await factor.fill(backup!);
    await phone.getByRole("button", { name: "Vérifier et continuer" }).click();
    await expect(phone).toHaveURL(/\/admin$/);

    await mobile.clearCookies();
    await login(phone, email, password);
    await factor.fill(backup!);
    await phone.getByRole("button", { name: "Vérifier et continuer" }).click();
    await expect(phone.locator("main").getByRole("alert")).toContainText("Code incorrect");
    await phone.screenshot({ path: info.outputPath("04-secours-utilise.png") });
    expect((await mobile.cookies()).some((cookie) => cookie.name === "jp_session")).toBe(false);
  } finally {
    await mobile.close();
    await sql`DELETE FROM users WHERE email = ${email}`;
    await sql`DELETE FROM admin_access_codes WHERE fingerprint = ${fingerprint}`;
    await sql.end();
  }
});
