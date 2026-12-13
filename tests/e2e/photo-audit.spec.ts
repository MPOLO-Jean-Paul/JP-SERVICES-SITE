import { expect, test } from "@playwright/test";
import postgres from "postgres";
import sharp from "sharp";
import { acceptCookies, ADMIN, login } from "./helpers";

const auditDatabase = "postgres://jp:jp_audit_local@127.0.0.1:5542/jp_audit";
const ciDatabase = "postgres://jp:jp_ci_password@127.0.0.1:5432/jpservices";
const database = process.env.DATABASE_URL ?? "";
const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3000";
const local = /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(baseURL);

async function syntheticPng(width: number, height: number) {
  const raw = Buffer.alloc(width * height * 3);
  let noise = 123456789;
  for (let index = 0; index < raw.length; index++) {
    noise = (Math.imul(1664525, noise) + 1013904223) >>> 0;
    raw[index] = noise >>> 24;
  }
  return sharp(raw, { raw: { width, height, channels: 3 } }).png().toBuffer();
}

test("photos d’actualité et d’équipe : plus de 1 Mio, refus et remplacement", async ({ page, request }, info) => {
  test.skip(!local || ![auditDatabase, ciDatabase].includes(database), "PostgreSQL éphémère et navigateur local uniquement");
  await page.setViewportSize({ width: 390, height: 844 });
  await acceptCookies(page);
  await login(page, ADMIN.email, ADMIN.password, "/admin/connexion");
  await expect(page).toHaveURL(/\/admin$/);
  const medium = await syntheticPng(800, 540);
  const large = await syntheticPng(1000, 700);
  expect(medium.length).toBeGreaterThan(1024 * 1024);
  expect(medium.length).toBeLessThan(1536 * 1024);
  expect(large.length).toBeGreaterThan(1536 * 1024);
  const sql = postgres(database, { max: 1 });
  try {
    for (const kind of ["equipe", "actualites"] as const) {
      const member = kind === "equipe";
      const title = `Fixture photo ${kind} ${Date.now()}`;
      const url = `/admin/${kind}`;
      const file = member ? "#f-photo" : "#f-media";
      const submit = (name: string) => page.getByRole("button", { name, exact: true });
      const titleInput = page.locator(member ? "#f-nom" : "#f-titre");
      const details = page.locator(member ? "#f-role" : "#f-contenu");
      const read = () => member
        ? sql<{ id: number; key: string }[]>`select id, photo as key from equipe where nom = ${title}`
        : sql<{ id: number; key: string }[]>`select id, media as key from actualites where titre = ${title}`;
      await page.goto(url);
      await titleInput.fill(title);
      await details.fill("Texte synthétique de la publication.");
      await expect(page.locator(file)).toHaveAccessibleDescription(/JPEG.*20 Mio/);
      await page.locator(file).setInputFiles({ name: "initial.png", mimeType: "image/png", buffer: medium });
      await submit(member ? "Enregistrer" : "Publier").click();
      await expect(page.getByRole("status")).toContainText(member ? "Membre enregistré." : "Actualité publiée.");
      const [original] = await read();
      if (!original) throw new Error("La photo d’origine n’a pas été enregistrée.");
      expect(original.key).toMatch(/\.png$/);
      await page.goto(`${url}?edit=${original.id}`);

      await details.fill("Champ conservé après le refus de la photo.");
      await page.locator(file).setInputFiles({ name: "refuse.png", mimeType: "image/png", buffer: Buffer.from("image synthétique illisible") });
      await submit("Enregistrer").click();
      await expect(page.getByRole("alert").filter({ hasText: /illisible|non reconnu/ })).toBeVisible();
      await expect(details).toHaveValue("Champ conservé après le refus de la photo.");
      expect((await read())[0]?.key).toBe(original.key);
      expect((await request.get("/" + original.key)).ok()).toBe(true);
      await info.attach(`${kind}-image-refusee`, { body: await page.screenshot(), contentType: "image/png" });

      // Force the update, not the input validation, to reject a staged replacement.
      if (member) await sql`alter table equipe add constraint audit_photo_write check (role <> 'Échec SQL synthétique')`;
      else await sql`alter table actualites add constraint audit_photo_write check (contenu <> 'Échec SQL synthétique')`;
      try {
        await details.fill("Échec SQL synthétique");
        await page.locator(file).setInputFiles({ name: "sql-refus.png", mimeType: "image/png", buffer: large });
        await submit("Enregistrer").click();
        const errorMessage = member ? /La base de données n’a pas confirmé l’enregistrement/ : /Impossible d’enregistrer/;
        await expect(page.getByRole("alert").filter({ hasText: errorMessage })).toBeVisible();
        await expect(details).toHaveValue("Échec SQL synthétique");
        expect((await read())[0]?.key).toBe(original.key);
        expect((await request.get("/" + original.key)).ok()).toBe(true);
      } finally {
        if (member) await sql`alter table equipe drop constraint audit_photo_write`;
        else await sql`alter table actualites drop constraint audit_photo_write`;
      }

      await details.fill("Photo de remplacement enregistrée.");
      await page.locator(file).setInputFiles({ name: "remplacement.png", mimeType: "image/png", buffer: large });
      await submit("Enregistrer").click();
      await expect(page.getByRole("status")).toContainText(member ? "Membre enregistré." : "Actualité enregistrée.");
      const [replacement] = await read();
      if (!replacement) throw new Error("La photo de remplacement n’a pas été enregistrée.");
      expect(replacement.key).toMatch(/\.webp$/);
      const image = await request.get("/" + replacement.key);
      expect(image.ok()).toBe(true);
      expect((await image.body()).length).toBeLessThan(large.length);
      expect((await request.get("/" + original.key)).status()).toBe(404);
    }
  } finally {
    await sql.end();
  }
});
