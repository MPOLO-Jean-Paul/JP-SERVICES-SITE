import path from "node:path";
import { mkdir, writeFile } from "node:fs/promises";
import { expect, test as base, type Page } from "@playwright/test";
import { acceptCookies, isolatedDatabases, loginTestAdmin, testDatabase } from "./helpers";

/** Une seule connexion administrateur pour toute la suite (la connexion est limitée à 8 essais / 15 min). */
let shared: Page;
const test = base.extend<{ page: Page }>({ page: async ({}, provide) => provide(shared) });
test.describe.configure({ mode: "serial" });
base.beforeAll(async ({ browser }) => {
  shared = await (await browser.newContext({ locale: "fr-FR" })).newPage();
  await acceptCookies(shared);
  await loginTestAdmin(shared);
});
base.afterAll(async () => shared?.context().close());

test("toutes les rubriques de la console s’ouvrent", async ({ page }) => {
  for (const r of ["/admin", "/admin/utilisateurs", "/admin/formations", "/admin/horaires", "/admin/abonnements", "/admin/live", "/admin/logiciels", "/admin/actualites", "/admin/publicites", "/admin/produits", "/admin/projets", "/admin/forum", "/admin/partenariats", "/admin/messages", "/admin/support", "/admin/newsletter", "/admin/equipe", "/admin/parametres", "/admin/sante", "/admin/journal"]) {
    const res = await page.goto(r);
    expect(res?.status(), r).toBe(200);
  }
});

test("le tableau des logiciels défile dans sa carte sur téléphone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 820 });
  await page.goto("/admin/logiciels");
  const table = page.getByRole("region", { name: "Tableau de données" });
  await expect(table).toBeVisible();
  const sizes = await table.evaluate(element => ({
    viewport: window.innerWidth,
    document: document.documentElement.scrollWidth,
    table: element.scrollWidth,
    container: element.clientWidth,
  }));
  expect(sizes.document).toBeLessThanOrEqual(sizes.viewport + 1);
  expect(sizes.table).toBeGreaterThan(sizes.container);
  await expect(page.getByText("Faites défiler le tableau pour voir les autres colonnes.")).toBeVisible();
  await table.focus();
  await expect(table).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => table.evaluate(element => element.scrollLeft)).toBeGreaterThan(0);
  await page.setViewportSize({ width: 1280, height: 800 });
});

test("publier une formation avec image puis la retrouver au catalogue", async ({ page }, info) => {
  const titre = `Formation test ${Date.now()}`;
  await mkdir(info.outputDir, { recursive: true });
  const png = path.join(info.outputDir, "cover.png");
  // PNG synthétique de 1×1 pixel avec un IDAT décodable par Chromium.
  await writeFile(png, Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgyNvyHwADtgIivj2ESQAAAABJRU5ErkJggg==", "base64"));
  await page.goto("/admin/formations/nouvelle");
  await page.getByLabel("Titre de la formation").fill(titre);
  await page.getByLabel("Durée totale").fill("3 semaines");
  await page.getByLabel(/Tarif/).fill("45");
  await page.getByLabel("Description détaillée").fill("Description complète de la formation de test, suffisamment longue.");
  await page.getByLabel(/Programme/).fill("Module A\nModule B");
  await page.locator("#f-image").setInputFiles(png);
  await page.getByRole("button", { name: /Publier la formation/ }).click();
  await expect(page.getByText("La formation a été publiée.")).toBeVisible();
  await page.goto("/formations");
  await expect(page.getByRole("heading", { name: titre })).toBeVisible();
  // Cliquer sur le vrai lien contenu dans le titre, pas sur le bloc h3 qui le dépasse.
  await page.getByRole("heading", { name: titre }).getByRole("link", { name: titre }).click();
  await expect(page).toHaveURL(/\/formations\/\d+$/);
  await expect(page.getByRole("heading", { level: 1, name: titre })).toBeVisible();
  await page.setViewportSize({ width: 360, height: 780 });
  await expect(page.getByRole("navigation", { name: "Sections de la formation" })).toBeVisible();
  await expect(page.getByRole("complementary", { name: "Inscription à la formation" })).toBeVisible();
  const dims = await page.evaluate(() => ({ viewport: window.innerWidth, content: document.documentElement.scrollWidth }));
  expect(dims.content, "Fiche de formation : débordement mobile").toBeLessThanOrEqual(dims.viewport);
  await page.setViewportSize({ width: 1280, height: 800 });
});

test("modifier les paramètres du site met à jour le bandeau", async ({ page }) => {
  const texte = `Annonce de test ${Date.now()}`;
  await page.goto("/admin/parametres");
  await expect(page.getByRole("heading", { name: "Annonce" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Coordonnées" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Réseaux sociaux" })).toBeVisible();
  await page.getByLabel(/Texte du bandeau/).fill(texte);
  await page.getByRole("button", { name: /Enregistrer les paramètres/ }).click();
  await expect(page.getByText("Paramètres enregistrés.")).toBeVisible();
  await page.goto("/");
  await expect(page.getByText(texte)).toBeVisible();
});

test("le menu administrateur mobile est accessible et se ferme au clavier", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/admin");
  await page.evaluate(() => window.scrollTo(0, 480));
  const trigger = page.getByRole("button", { name: "Ouvrir le menu d’administration" });
  await expect(trigger).toBeInViewport();
  await trigger.click();
  const drawer = page.getByRole("dialog", { name: "Menu d’administration" });
  await expect(drawer).toBeVisible();
  expect((await drawer.boundingBox())?.y).toBe(0);
  const navigation = drawer.getByRole("navigation", { name: "Administration" });
  expect(await navigation.evaluate(el => el.scrollHeight - el.clientHeight)).toBeGreaterThan(0);
  await drawer.getByRole("button", { name: "Apparence" }).click();
  const appearance = drawer.getByRole("menu");
  await expect(appearance).toBeVisible();
  await appearance.getByRole("menuitemradio", { name: /sombre/i }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(drawer).toBeVisible();
  const search = drawer.getByRole("textbox", { name: "Rechercher une rubrique" });
  await search.fill("equipe");
  await expect(navigation.getByRole("link", { name: "Équipe JP-Services" })).toBeVisible();
  await search.fill("rubrique-inconnue");
  await expect(navigation.getByRole("status")).toContainText("Aucune rubrique trouvée");
  await page.keyboard.press("Escape");
  await expect(drawer).not.toBeVisible();
  await expect(trigger).toBeFocused();
  await trigger.click();
  await expect(search).toHaveValue("");
  await page.setViewportSize({ width: 360, height: 720 });
  await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
  const profile = drawer.getByTestId("admin-sidebar-profile");
  const logout = drawer.getByRole("button", { name: "Se déconnecter" });
  const picture = await profile.boundingBox();
  const action = await logout.boundingBox();
  expect(action!.y).toBeGreaterThanOrEqual(picture!.y + picture!.height);
  expect(action!.y + action!.height).toBeLessThanOrEqual(721);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  await drawer.locator('a[href="/admin/formations"]').click();
  await expect(page).toHaveURL(/\/admin\/formations$/);
  await expect(drawer).not.toBeVisible();
  await trigger.click();
  await drawer.getByRole("link", { name: "Formations", exact: true }).click();
  await expect(drawer).not.toBeVisible();

  await trigger.click();
  await expect(drawer).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(drawer).not.toBeAttached();
  await expect(page.getByRole("complementary", { name: "Navigation de la console" })).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.body.hasAttribute("data-scroll-locked"))).toBe(false);
  await page.evaluate(() => localStorage.removeItem("jp-theme"));
  await page.reload();
});

test("sur téléphone, la boîte de réception ouvre un message et permet de revenir à la liste", async ({ page, baseURL }) => {
  const database = process.env.DATABASE_URL;
  test.skip(!database || !isolatedDatabases.includes(database) || !/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(baseURL ?? ""), "Base et application locales uniquement");
  const sql = testDatabase();
  const subject = `Demande fictive ${Date.now()}`;
  try {
    await sql`INSERT INTO messages (nom, email, sujet, message, notification_state) VALUES ('Personne fictive', 'boite-test@example.test', ${subject}, 'Message de démonstration.', 'failed')`;
    await page.setViewportSize({ width: 390, height: 820 });
    await page.goto("/admin/messages");
    const message = page.getByRole("link", { name: new RegExp(subject) });
    await expect(message).toContainText("Échec de l’envoi");
    await expect(page.getByRole("heading", { name: subject })).toBeHidden();
    await message.click();
    await expect(page.getByRole("heading", { name: subject })).toBeInViewport();
    await expect(page.getByRole("heading", { name: "Boîte de réception" })).toBeHidden();
    await page.getByRole("link", { name: "Tous les messages" }).click();
    await expect(message).toBeVisible();
    const invalid = await page.goto("/admin/messages?id=incorrect");
    expect(invalid?.status()).toBe(200);
    await expect(page.getByRole("status")).toContainText("Ce message est introuvable");
  } finally {
    await sql`DELETE FROM messages WHERE email = 'boite-test@example.test' AND sujet = ${subject}`;
    await sql.end();
    await page.setViewportSize({ width: 1280, height: 800 });
  }
});

test("ajouter un membre sans photo puis modifier sa photo", async ({ page }, info) => {
  const name = "Membre fictif " + Date.now();
  const png = path.join(info.outputDir, "team-test.png");
  await mkdir(info.outputDir, { recursive: true });
  await writeFile(png, Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgyNvyHwADtgIivj2ESQAAAABJRU5ErkJggg==", "base64"));
  await page.goto("/admin/equipe");
  await page.locator("#f-nom").fill(name);
  await page.locator("#f-role").fill("Fonction fictive");
  await page.locator("#f-email").fill("membre-fictif@example.test");
  await page.locator("#f-linkedin").fill("https://www.linkedin.com/in/test");
  await page.locator("#f-photo").setInputFiles(png);
  await page.locator("#f-sans_photo").check();
  await page.getByRole("button", {name:"Enregistrer",exact:true}).click();
  await expect(page.getByText("Membre enregistré.")).toBeVisible();
  const row = page.getByRole("row").filter({hasText:name});
  await expect(row).toBeVisible();
  await row.getByRole("link",{name:"Modifier"}).click();
  await expect(page.getByRole("heading", { name: `Modifier « ${name} »` })).toBeVisible();
  await expect(page.getByRole("checkbox", { name: "Conserver la photo actuelle" })).not.toBeChecked();
  await page.locator("#f-photo").setInputFiles(png);
  await page.getByRole("button",{name:"Enregistrer",exact:true}).click();
  await expect(page.getByText("Membre enregistré.")).toBeVisible();
  await expect(row.locator('img[src*="equipe"]')).toBeVisible();
});

base("les pages privées exigent une connexion et l’initialisation est accessible", async ({ page, request }) => {
  await acceptCookies(page);
  await page.goto("/admin/messages");
  await expect(page).toHaveURL(/\/connexion$/);
  await expect(page.getByRole("heading", { name: "Se connecter" })).toBeVisible();
  await page.getByRole("link", { name: "Activer ou récupérer un accès administrateur" }).click();
  await expect(page.getByRole("heading", { name: "Activer ou récupérer l’accès" })).toBeVisible();
  const res = await request.get("/admin/newsletter/export");
  expect(res.status()).toBe(403);
});

test("cycle d’une campagne : brouillon, publication, pause", async ({ page }) => {
  const title = "Campagne test " + Date.now();
  await page.goto("/admin/publicites");
  await page.locator("#f-title").fill(title);
  await page.locator("#f-body").fill("Une offre de test destinée uniquement à la recette.");
  await page.locator("#f-destination").fill("/services");
  await page.locator("#f-status").selectOption("draft");
  await page.locator("#f-image").setInputFiles({
    name: "campagne.png", mimeType: "image/png",
    buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgyNvyHwADtgIivj2ESQAAAABJRU5ErkJggg==", "base64"),
  });
  await page.getByRole("button",{name:"Enregistrer",exact:true}).click();
  await expect(page.getByText("Campagne enregistrée.")).toBeVisible();
  const row = page.getByRole("row").filter({hasText:title});
  await expect(row.getByText("Brouillon")).toBeVisible();
  await expect(row.getByRole("link",{name:"Voir",exact:true})).toHaveCount(0);
  await row.getByRole("link",{name:"Modifier",exact:true}).click();
  await expect(page.getByRole("heading",{name:"Aperçu du dernier enregistrement"})).toBeVisible();
  const preview = page.locator('img[src^="/api/admin/campaigns/image/"]');
  const previewUrl = (await preview.getAttribute("src"))!;
  const id = previewUrl.split("/").pop()!;
  const imageUrl = "/api/campaigns/image/" + id;
  const anonymous = await page.context().browser()!.newContext();
  try {
    const privateResponse = await page.request.get(previewUrl);
    expect(privateResponse.status()).toBe(200);
    expect(privateResponse.headers()["cache-control"]).toContain("no-store");
    expect(privateResponse.headers()["cdn-cache-control"]).toBe("no-store");
    expect((await anonymous.request.get(previewUrl)).status()).toBe(404);
    expect((await anonymous.request.get(imageUrl)).status()).toBe(404);
    const sql = testDatabase();
    try {
      const [stored] = await sql`SELECT image FROM ad_campaigns WHERE id = ${id}`;
      if (!stored) throw new Error("Campagne fictive introuvable.");
      expect(stored.image).toMatch(/^private\/campaigns\//);
      expect((await anonymous.request.get("/uploads/" + stored.image)).status()).toBe(404);
    } finally {
      await sql.end();
    }
  } finally {
    await anonymous.close();
  }
  await page.getByRole("link",{name:"Rapport des régies payantes"}).click();
  await expect(page.getByRole("heading",{name:"Rapport des régies payantes",exact:true})).toBeVisible();
  await page.getByRole("combobox",{name:"Période"}).selectOption("7");
  await page.getByRole("button",{name:"Actualiser les rapports"}).click();
  await expect(page.getByText("Aucune régie configurée. Aucun appel externe effectué.")).toBeVisible();
  await page.getByRole("link",{name:"Retour à la campagne"}).click();
  await page.locator("#f-status").selectOption("published");
  await page.getByRole("button",{name:"Enregistrer",exact:true}).click();
  await expect(page.getByText("Campagne enregistrée.")).toBeVisible();
  await expect(row.getByText("Active")).toBeVisible();
  const href = await row.getByRole("link",{name:"Voir",exact:true}).getAttribute("href");
  expect(href).toMatch(/^\/annonces\/\d+$/);
  await page.goto(href!);
  await expect(page.getByRole("heading",{level:1,name:title})).toBeVisible();
  const origin = new URL(page.url()).origin;
  const publicContext = await page.context().browser()!.newContext();
  try {
    const published = await publicContext.request.get(imageUrl);
    expect(published.status()).toBe(200);
    expect(published.headers()["cache-control"]).toContain("no-store");
    expect(published.headers()["cloudflare-cdn-cache-control"]).toBe("no-store");
  } finally {
    await publicContext.close();
  }
  expect((await page.request.get("/_next/image?url=" + encodeURIComponent(imageUrl) + "&w=640&q=75")).status()).toBe(404);
  const endpoint = "/api/campaigns/event?id="+id+"&event=view&source=google";
  // No real user data or external ad network: the CI database is ephemeral.
  const forbidden = await page.request.post(endpoint,{headers:{origin:"https://example.invalid",cookie:"jp_consent=all"}});
  expect(forbidden.status()).toBe(403);
  const refused = await page.request.post(endpoint,{headers:{origin,cookie:"jp_consent=essential"}});
  expect(refused.status()).toBe(204);
  const accepted = await page.request.post(endpoint,{headers:{origin,cookie:"jp_consent=all"}});
  expect(accepted.status()).toBe(204);
  const click = await page.request.post(endpoint.replace("event=view","event=click"),{headers:{origin,cookie:"jp_consent=all"}});
  expect(click.status()).toBe(204);
  await page.goto("/admin/publicites");
  await expect(row.getByRole("cell",{name:"1 / 1",exact:true})).toBeVisible();
  await row.getByRole("button",{name:"Pause",exact:true}).click();
  await expect(row.getByText("En pause")).toBeVisible();
  const visitor = await page.context().browser()!.newContext();
  try {
    expect((await visitor.request.get(imageUrl)).status()).toBe(404);
    const sql = testDatabase();
    try {
      await sql`UPDATE ad_campaigns SET status = 'published', starts_on = current_date - 2, ends_on = current_date - 1 WHERE id = ${id}`;
      expect((await visitor.request.get(imageUrl)).status()).toBe(404);
      expect((await page.request.get(previewUrl)).status()).toBe(200);
      await sql`UPDATE ad_campaigns SET status = 'paused' WHERE id = ${id}`;
    } finally {
      await sql.end();
    }
  } finally {
    await visitor.close();
  }
  await page.request.post(endpoint,{headers:{origin,cookie:"jp_consent=all"}});
  await page.reload();
  await expect(row.getByRole("cell",{name:"1 / 1",exact:true})).toBeVisible();
  const response=await page.goto(href!);
  // A streamed Next.js response can carry a 200 status with a not-found UI.
  expect([200,404]).toContain(response?.status());
  await expect(page.getByRole("heading",{level:1,name:title})).toHaveCount(0);
});

test("le bouton sous le profil ferme la session de la console", async ({ page }) => {
  await page.goto("/admin");
  const sidebar = page.getByRole("complementary", { name: "Navigation de la console" });
  const profile = await sidebar.getByTestId("admin-sidebar-profile").boundingBox();
  const logout = sidebar.getByRole("button", { name: "Se déconnecter" });
  const action = await logout.boundingBox();
  expect(action!.y).toBeGreaterThanOrEqual(profile!.y + profile!.height);
  await logout.click();
  await expect(page).toHaveURL(/\?deconnecte=1$/);
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/connexion$/);
});
