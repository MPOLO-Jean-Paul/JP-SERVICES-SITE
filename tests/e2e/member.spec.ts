import { expect, test } from "@playwright/test";
import { acceptCookies, forceActivationCode, forceResetCode, login } from "./helpers";

test.describe.configure({ mode: "serial" });
const email = `membre.${Date.now()}@exemple.test`;
const password = "Membre-Test-2026";

test.beforeEach(async ({ page }) => acceptCookies(page));

test("inscription, activation et accès à l’espace membre", async ({ page }) => {
  await page.goto("/inscription");
  await page.locator("#prenom").fill("Aline");
  await page.locator("#nom").fill("Test");
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.locator("#mot_de_passe").fill(password);
  await page.locator("#confirmer_mot_de_passe").fill(password);
  await page.getByRole("button", { name: /Créer mon compte/ }).click();
  await page.waitForURL(/\/activation/);
  const code = await forceActivationCode(email);
  await page.getByLabel(/Code d’activation/).fill(code);
  await page.getByRole("button", { name: /Activer mon compte/ }).click();
  await page.waitForURL(/\/profil/);
  await expect(page.locator("h1")).toContainText("Bonjour Aline");
});

test("espace membre mobile sans débordement horizontal", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await login(page, email, password);
  await page.waitForURL((url) => url.pathname === "/profil");

  const navigation = page.getByRole("navigation", { name: "Rubriques de mon espace" });
  await expect(navigation).toBeVisible();
  await expect(navigation.getByRole("link", { name: "Mon profil" })).toHaveAttribute("aria-current", "page");
  const navScroll = await navigation.evaluate((element) => ({
    scroll: element.scrollWidth,
    viewport: element.clientWidth,
  }));
  expect(navScroll.scroll).toBeGreaterThan(navScroll.viewport);
  await expect(navigation.getByRole("link", { name: "Notifications" })).toBeAttached();

  const width = await page.evaluate(() => ({
    document: document.documentElement.scrollWidth,
    viewport: window.innerWidth,
  }));
  expect(width.document).toBeLessThanOrEqual(width.viewport + 1);

  await navigation.getByRole("link", { name: "Formations" }).click();
  await page.waitForURL((url) => url.pathname === "/abonnements");
  await expect(page.getByRole("heading", { name: "Mes formations" })).toBeVisible();
  const nextWidth = await page.evaluate(() => ({
    document: document.documentElement.scrollWidth,
    viewport: window.innerWidth,
  }));
  expect(nextWidth.document).toBeLessThanOrEqual(nextWidth.viewport + 1);
});

test("mot de passe incorrect refusé", async ({ page }) => {
  await login(page, email, "Mauvais-Passe-2026");
  await expect(page.getByText("Identifiant ou mot de passe incorrect.")).toBeVisible();
});

test("inscription à une formation puis demande de planning", async ({ page, browser }) => {
  await login(page, email, password);
  await page.waitForURL(/\/profil/);
  await page.goto("/formations");
  await page.locator("article a").first().click();
  await page.waitForURL(/\/formations\/\d+$/);
  const legacyPath = new URL(page.url()).pathname + "/programme";
  await page.getByRole("button", { name: /S’inscrire à cette formation/ }).click();
  await expect(page.getByText("Vous êtes inscrit")).toBeVisible();
  await page.getByRole("link", { name: /Organiser mon programme/ }).click();
  await page.waitForURL(/\/abonnements\/programme\/prg_[A-Za-z0-9_-]{43}$/);
  const privateUrl = page.url();
  const legacy = await page.goto(legacyPath);
  await expect(page).toHaveURL(privateUrl);
  expect(legacy?.headers()["x-robots-tag"]).toContain("noindex");
  expect(legacy?.headers()["cache-control"]).toContain("no-store");
  const anonymous = await browser.newContext();
  try {
    const visitor = await anonymous.newPage();
    await visitor.goto(privateUrl);
    await visitor.waitForURL(/\/connexion/);
  } finally { await anonymous.close(); }
  await page.getByRole("button", { name: /^(Lundi|Mardi|Mercredi|Jeudi|Vendredi|Samedi)$/ }).first().click();
  await page.getByRole("button", { name: /Vérifier mon programme/ }).click();
  await expect(page.getByText("Dernière vérification")).toBeVisible();
  await page.getByRole("button", { name: /Confirmer et transmettre/ }).click();
  await expect(page.getByText(/bien été transmise/)).toBeVisible();
  await expect(page).toHaveURL(privateUrl + "?envoye=1");
  await page.goto("/abonnements");
  await expect(page.getByRole("link", {name:"Voir mon programme"})).toHaveAttribute("href",new URL(privateUrl).pathname);
});

test("publication sur le forum, réponse et mention J’aime", async ({ page }) => {
  await login(page, email, password);
  await page.waitForURL(/\/profil/);
  await page.goto("/forum/nouveau");
  await page.getByLabel("Titre").fill("Question de test automatisé");
  await page.getByLabel("Contenu").fill("Ceci est une publication créée par le test de bout en bout du forum.");
  await page.getByRole("button", { name: "Publier" }).click();
  await page.waitForURL(/\/forum\/\d+$/);
  await page.getByPlaceholder("Écrivez votre réponse ici…").fill("Réponse automatique au sujet.");
  await page.getByRole("button", { name: /Publier la réponse/ }).click();
  await expect(page.getByText("Votre réponse a été publiée.")).toBeVisible();
  await page.getByRole("button", { name: /Aimer cette publication/ }).first().click();
  await expect(page.getByRole("button", { name: /Ne plus aimer/ }).first()).toBeVisible();

  await page.setViewportSize({ width: 320, height: 820 });
  await page.goto("/forum");
  const sort = page.getByRole("group", { name: "Trier les publications" });
  const discussed = sort.getByRole("button", { name: "Plus commentés" });
  await discussed.click();
  await expect(discussed).toHaveAttribute("aria-pressed", "true");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(321);
});

test("formulaire de contact : enregistrement confirmé", async ({ page }) => {
  await page.goto("/contact");
  await page.locator("#nom").fill("Visiteur Test");
  await page.locator("#email").fill("visiteur@exemple.test");
  await page.locator("#sujet").fill("Demande d’information");
  await page.locator("#message").fill("Bonjour, je souhaite des informations sur vos formations bureautiques.");
  await page.getByRole("button", { name: /Envoyer le message/ }).click();
  await expect(page.locator(".jp-contact-form form").getByRole("status")).toContainText("Votre message a bien été enregistré.");
});

test("un membre ne peut pas accéder à l’administration", async ({ page }) => {
  await login(page, email, password);
  await page.waitForURL(/\/profil/);
  await page.goto("/admin");
  await expect(page).not.toHaveURL(/\/admin/);
});


test("déconnexion invalide la session, sans accès aux pages protégées", async ({ page }) => {
  await login(page, email, password);
  await page.waitForURL(/\/profil/);
  await page.setViewportSize({ width: 320, height: 320 });
  await page.getByRole("banner").getByRole("button", { name: "Mon espace", exact: true }).click();
  const menu = page.getByRole("menu");
  await expect.poll(() => menu.evaluate(element => {
    const box = element.getBoundingClientRect();
    return box.top >= 0 && box.bottom <= innerHeight + 1;
  })).toBe(true);
  await page.keyboard.press("End");
  await expect(menu.getByRole("menuitem", { name: /Se déconnecter/i })).toBeFocused();
  await page.keyboard.press("Enter");
  await page.waitForURL(/deconnecte=1/);
  await page.goto("/profil");
  await page.waitForURL(/\/connexion/);
  expect(page.url()).toContain("redirect_to");
});

test("réinitialisation du mot de passe : code incorrect refusé, ancien mot de passe invalidé", async ({ page }) => {
  await page.goto("/mot-de-passe-oublie");
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByRole("button", { name: /Envoyer le code/ }).click();
  await page.waitForURL(/\/mot-de-passe\/reinitialiser/);
  await page.locator("#code").fill("000001");
  await page.locator("#mot_de_passe").fill("Nouveau-Membre-Test-2026");
  await page.locator("#confirmer_mot_de_passe").fill("Nouveau-Membre-Test-2026");
  await page.getByRole("button", { name: /Enregistrer le mot de passe/ }).click();
  await expect(page.getByText(/Code invalide ou expiré/)).toBeVisible();
  const code = await forceResetCode(email);
  await page.locator("#code").fill(code);
  await page.locator("#mot_de_passe").fill("Nouveau-Membre-Test-2026");
  await page.locator("#confirmer_mot_de_passe").fill("Nouveau-Membre-Test-2026");
  await page.getByRole("button", { name: /Enregistrer le mot de passe/ }).click();
  await page.waitForURL(/\/connexion\?reinitialise=1/);
  await login(page, email, password);
  await expect(page.getByText("Identifiant ou mot de passe incorrect.")).toBeVisible();
  await login(page, email, "Nouveau-Membre-Test-2026");
  await page.waitForURL(/\/profil/);
});
