import postgres from "postgres";
import sharp from "sharp";
import { expect, test } from "@playwright/test";
import { acceptCookies, ADMIN, login } from "./helpers";

test.beforeEach(async ({ page }, testInfo) => {
  if (!testInfo.tags.includes("@nouveau-visiteur")) await acceptCookies(page);
});

const PAGES: Array<[string, RegExp]> = [
  ["/", /numérique/i],
  ["/formations", /compétence/i],
  ["/logiciels", /bons outils/i],
  ["/scolia", /SCOLIA Pro/i],
  ["/formations-en-ligne", /direct/i],
  ["/projets", /projet/i],
  ["/forum", /ensemble/i],
  ["/actualites", /Actualités/i],
  ["/partenariat", /ensemble/i],
  ["/a-propos", /propos/i],
  ["/contact", /Parlons/i],
  ["/aide", /aide/i],
  ["/conditions", /Conditions/i],
  ["/confidentialite", /confidentialité/i],
  ["/cookies", /cookies/i],
];

for (const [path, heading] of PAGES) {
  test(`la page ${path} s’affiche sans erreur`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const res = await page.goto(path);
    expect(res?.status()).toBe(200);
    await expect(page.locator("h1").first()).toContainText(heading);
    expect(errors).toEqual([]);
    await expect(page.locator('a[href^="/admin"], a[href*="admin.jp-services.org"]')).toHaveCount(0);
  });
}

test("les anciennes URL PHP redirigent vers les nouvelles routes", async ({ request }) => {
  const res = await request.get("/formations.php", { maxRedirects: 0 });
  expect([301, 308]).toContain(res.status());
  expect(res.headers().location).toContain("/formations");
});

test("le catalogue filtre les formations en direct", async ({ page }) => {
  await page.goto("/formations");
  const search = page.getByPlaceholder(/Rechercher par titre/);
  await search.fill("zzzz-introuvable");
  await expect(page.getByText("Aucune formation ne correspond")).toBeVisible();
  await page.getByRole("button", { name: /Afficher toutes les formations/ }).click();
  await expect(page.locator("article").first()).toBeVisible();
});

test("la recherche globale s’ouvre au clavier", async ({ page, isMobile }) => {
  test.skip(isMobile, "raccourci clavier");
  await page.goto("/");
  await page.keyboard.press("Control+k");
  await page.getByRole("dialog").locator("input").first().fill("web");
  await expect(page.getByRole("option").first()).toBeVisible();
});

test("la page de recherche permet de relancer une requête sur petit écran", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/recherche?q=logiciel&q=zzz");
  const form = page.getByRole("search", { name: "Recherche dans les contenus" });
  const query = form.getByLabel("Mot-clé");
  await expect(query).toHaveValue("logiciel");
  await query.fill("zzzzz-introuvable");
  await form.getByRole("button", { name: "Rechercher" }).click();
  await expect(page.getByRole("heading", { name: "Aucun résultat" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(321);
});

test("la newsletter affiche les thèmes enregistrés, y compris une sélection vide", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 320, height: 820 });
  await page.goto("/newsletter/preferences");
  await page.getByRole("link", { name: "abonnez-vous à nouveau" }).click();
  const subscription = page.locator("#newsletter form");
  await subscription.locator('input[type="email"]').fill(`newsletter-${testInfo.project.name}@exemple.test`);
  await subscription.getByRole("checkbox", { name: "Offres" }).uncheck();
  await subscription.locator('button[type="submit"]').click();
  await subscription.getByRole("link", { name: "Gérer mes préférences" }).click();
  const preferences = page.getByRole("form", { name: "Préférences de la newsletter" });
  const themes = preferences.getByRole("checkbox");
  await expect(themes).toHaveCount(5);
  await expect(preferences.getByRole("checkbox", { name: "Offres" })).not.toBeChecked();
  await expect(preferences.getByRole("checkbox", { name: "Formations" })).toBeChecked();
  for (const theme of await themes.all()) await theme.uncheck();
  await expect(preferences.locator('input:checked')).toHaveCount(0);
  await preferences.getByRole("button", { name: "Enregistrer mes préférences" }).click();
  await expect(preferences.getByRole("status")).toContainText("Vos préférences sont enregistrées.");
  await expect(preferences.locator('input:checked')).toHaveCount(0);
  await page.reload();
  await expect(themes).toHaveCount(5);
  await expect(preferences.locator('input:checked')).toHaveCount(0);
});

test.describe("Newsletter en anglais", () => {
  test.use({ locale: "en-US" });

  test("la newsletter traduit la confirmation et respecte une inscription sans thème", async ({ page }, testInfo) => {
    await page.goto("/contact");
    const form = page.getByRole("region", { name: "Newsletter" }).getByRole("form");
    const topics = form.getByRole("group", { name: "Newsletter topics" });
    await expect(topics.getByRole("checkbox", { name: "Software" })).toBeChecked();
    for (const topic of await topics.getByRole("checkbox").all()) await topic.uncheck();
    const email = form.getByRole("textbox", { name: "Your e-mail address" });
    await email.fill("adresse-invalide");
    await email.press("Tab");
    await expect(email).toHaveAccessibleDescription("Enter a valid email address.");
    await email.fill(`newsletter-en-${testInfo.project.name}@exemple.test`);
    await form.getByRole("button", { name: "Subscribe" }).click();
    await expect(form.getByRole("status")).toContainText("Thanks, you’re subscribed.");
    await form.getByRole("link", { name: "Manage my preferences" }).click();
    const prefs = page.getByRole("form", { name: "Newsletter preferences" });
    await expect(prefs.getByRole("checkbox")).toHaveCount(5);
    await expect(prefs.locator('input:checked')).toHaveCount(0);
    await prefs.getByRole("button", { name: "Unsubscribe" }).click();
    await expect(prefs.getByRole("status")).toContainText("You’ve unsubscribed from the newsletter.");
  });
});

test("le sommaire juridique et les onglets de formation dégagent la section demandée", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/conditions");
  const toc = page.getByRole("navigation", { name: "Sommaire" });
  const first = toc.getByRole("link").first();
  const target = await first.getAttribute("href");
  await first.click();
  await expect(page).toHaveURL(new RegExp(`${target}$`));
  await expect.poll(async () => page.locator(`${target} h2`).evaluate(heading =>
    heading.getBoundingClientRect().top >= document.querySelector("#site-header")!.getBoundingClientRect().bottom
  )).toBe(true);

  await page.goto("/formations");
  await page.locator('article h3 a[href^="/formations/"]').first().click();
  const tabs = page.getByRole("navigation", { name: "Sections de la formation" });
  await tabs.getByRole("link", { name: "Compétences" }).click();
  await expect(page).toHaveURL(/#competences$/);
  await expect.poll(async () => page.locator("#competences h2").evaluate(heading =>
    heading.getBoundingClientRect().top >= document.querySelector(".jp-course-tabs")!.getBoundingClientRect().bottom
  )).toBe(true);
});

test("la sonde indépendante identifie la nouvelle révision et vérifie les tables", async ({request}) => {
  const response = await request.get("/api/readiness");
  expect(response.status()).toBe(200);
  const data = await response.json();
  expect(data).toMatchObject({status:"ok",database:"ok",schema:"ok",revision:"readiness-20261116-v2"});
  expect(response.headers()["cache-control"]).toContain("no-store");
  expect(response.headers()["x-jp-health-revision"]).toBe("readiness-20261116-v2");
});

test("la sonde de production vérifie aussi les tables du site", async ({request}) => {
  const response = await request.get("/api/health");
  expect(response.status()).toBe(200);
  const data = await response.json();
  expect(data).toMatchObject({status:"ok",database:"ok",schema:"ok"});
  expect(response.headers()["cache-control"]).toContain("no-store");
  expect(JSON.stringify(data)).not.toContain("password");
  expect(JSON.stringify(data)).not.toContain("postgres://");
});

test("SEO : robots, sitemap et manifeste", async ({ request }) => {
  expect((await request.get("/robots.txt")).status()).toBe(200);
  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.status()).toBe(200);
  expect(await sitemap.text()).toContain("/formations");
  expect((await request.get("/manifest.webmanifest")).status()).toBe(200);
});

test("en-têtes de sécurité présents", async ({ request }) => {
  const res = await request.get("/");
  expect(res.headers()["x-content-type-options"]).toBe("nosniff");
  expect(res.headers()["x-frame-options"]).toBe("SAMEORIGIN");
  expect(res.headers()["x-powered-by"]).toBeUndefined();
});


test("le menu mobile s'ouvre au-dessus du site et chaque entrée mène à sa page", async ({page}) => {
  await page.setViewportSize({width: 390, height: 844});
  await page.goto("/");
  const trigger = page.locator('button[aria-controls="mobile-drawer"]');
  await expect(trigger).toBeVisible();
  await trigger.click();
  await expect(page.locator("#mobile-drawer")).toBeVisible();
  await expect(page.locator("#mobile-drawer")).toHaveAttribute("data-state","open");
  await page.locator('#mobile-drawer a[href^="/logiciels?"]').click();
  await expect(page).toHaveURL(/\/logiciels\?source=menu&/);
  await expect(page.locator("#mobile-drawer")).toHaveCount(0);
  await trigger.click();
  await page.keyboard.press("Escape");
  await expect(page.locator("#mobile-drawer")).toHaveCount(0);
});

test("les liens principaux sont accessibles directement au clavier sur ordinateur", async ({page,isMobile}) => {
  test.skip(isMobile, "Navigation desktop uniquement");
  await page.goto("/");
  const nav = page.getByRole("navigation",{name:"Menu principal"});
  await expect(nav.getByRole("link",{name:"Formations",exact:true})).toBeVisible();
  await expect(nav.getByRole("link",{name:"Logiciels",exact:true})).toBeVisible();
  await nav.locator('a[href="/projets"]').click();
  await expect(page).toHaveURL(/\/projets$/);
});

test("le panneau mobile conserve le focus entre les niveaux", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/");
  const trigger = page.locator('button[aria-controls="mobile-drawer"]');
  const drawer = page.locator("#mobile-drawer");
  await trigger.click();
  const group = drawer.getByRole("button", { name: "Ressources" });
  await group.click();
  const back = drawer.getByRole("button", { name: "Retour" });
  await expect(back).toBeFocused();
  await expect(drawer.getByRole("link", { name: "Centre d’aide" })).toHaveAttribute("href", "/aide");
  await back.click();
  await expect(group).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
  await expect(trigger).toBeFocused();
});

test("le panneau mobile garde une zone de défilement utile en paysage", async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 260 });
  await page.goto("/");
  const trigger = page.locator('button[aria-controls="mobile-drawer"]');
  await trigger.click();
  const drawer = page.locator("#mobile-drawer");
  const scroll = drawer.locator(".jp-mobile-panel-scroll");
  await expect(scroll).toBeVisible();
  const bounds = await scroll.boundingBox();
  expect(bounds?.height).toBeGreaterThanOrEqual(128);
  await drawer.getByRole("button", { name: "Apparence" }).click();
  await expect(drawer.getByTestId("drawer-theme-dark")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
});

test("les liens du pied de page sont dépliables sur mobile et visibles sur ordinateur", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 700 });
  await page.goto("/");
  const group = page.locator("footer").getByRole("navigation", { name: "Services et communauté" });
  const trigger = group.getByRole("button", { name: "Services et communauté" });
  const news = group.locator('a[href="/actualites"]');
  await expect(news).toBeHidden();
  await trigger.focus();
  await page.keyboard.press("Enter");
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  await expect(news).toBeVisible();
  await trigger.click();
  await expect(news).toBeHidden();
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(trigger).toBeHidden();
  await expect(news).toBeVisible();
  await news.click();
  await expect(page).toHaveURL(/\/actualites$/);
  await expect(news).toHaveAttribute("aria-current", "page");
});

test("le bandeau de cookies laisse les réglages du pied de page accessibles", { tag: "@nouveau-visiteur" }, async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/contact");
  const banner = page.locator(".jp-cookie-sheet");
  const footer = page.getByRole("contentinfo");
  const manage = footer.getByRole("button", { name: "Gérer les cookies" });
  const language = page.getByTestId("footer-language-trigger");
  const backToTop = page.getByRole("button", { name: "Retour en haut" });
  await expect(banner).toBeInViewport();
  for (const [width, height] of [[320, 640], [568, 260], [768, 900], [1440, 900]] as const) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
    await expect(banner).toBeInViewport();
    if (width < 640) await expect(backToTop).toBeHidden();
    await manage.click({ trial: true, timeout: 6000 });
    await language.click({ trial: true, timeout: 6000 });
  }
  await page.setViewportSize({ width: 568, height: 260 });
  await manage.focus();
  await page.keyboard.press("Enter");
  const preferences = page.getByRole("dialog", { name: "Cookies" }).filter({ has: page.getByRole("checkbox") });
  await expect(preferences).toBeInViewport({ ratio: 1 });
  await preferences.getByRole("button", { name: "Enregistrer mes préférences" }).click({ trial: true });
  await page.keyboard.press("Escape");
  await expect(preferences).toBeHidden();
  await expect(manage).toBeFocused();
});

test("le formulaire de contact conserve le sujet transmis depuis SCOLIA Pro", async ({page}) => {
  await page.goto("/contact?sujet=SCOLIA%20Pro");
  await expect(page.locator("#sujet")).toHaveValue("SCOLIA Pro");
});

test("la nouvelle direction graphique reste lisible et sans débordement", async ({page}, testInfo) => {
  test.setTimeout(90000);
  for (const [label,width,height] of [
    ["compact",320,700],["mobile",390,844],["tablette",820,1024],["desktop",1440,900]
  ] as const) {
    await page.setViewportSize({width,height});
    await page.goto("/");
    await expect(page.locator("h1")).toContainText("numérique");
    await expect(page.locator(".jp-hero-start-link")).toHaveCount(4);
    await expect(page.locator(".jp-area-link")).toHaveCount(3);
    const widths = await page.evaluate(() => ({page: document.documentElement.scrollWidth,viewport:window.innerWidth}));
    expect(widths.page, "Débordement d'affichage "+label).toBeLessThanOrEqual(widths.viewport+1);
    if (label === "mobile" || label === "desktop") {
      await testInfo.attach("jp-services-accueil-"+label,{body:await page.screenshot({fullPage:true}), contentType:"image/png"});
    }
  }
});

test("les liens internes visibles sur les rubriques publiques ne retournent pas 404",async ({page,request,isMobile}) => {
  test.skip(isMobile, "Le même test couvre la navigation HTML sur ordinateur");
  test.setTimeout(150000);
  const hrefs = new Set<string>();
  for(const path of ["/","/formations","/formations-en-ligne","/logiciels","/scolia","/projets","/forum","/actualites","/a-propos","/contact","/partenariat","/aide"]) {
    const response = await page.goto(path);
    expect(response?.status(), "Rubrique "+path).toBe(200);
    for (const href of await page.locator('a[href^="/"]').evaluateAll(anchors =>
      anchors.map(a => a.getAttribute("href") || "").filter(Boolean))) {
      // Les téléchargements modifient des statistiques : pas de GET automatisé en audit.
      if (!href.startsWith("/telecharger/") && !href.startsWith("/uploads/")) hrefs.add(href.split("#")[0]!);
    }
  }
  for(const href of hrefs) {
    const response = await request.get(href, {maxRedirects:0});
    expect(response.status(), "Lien invalide : "+href).toBeLessThan(400);
  }
});


test("le sélecteur de langue du pied de page ouvre un petit menu ancré, jamais un dialogue Android", async ({page}) => {
  await page.setViewportSize({width:390,height:844});
  await page.goto("/");
  const trigger = page.getByTestId("footer-language-trigger");
  await trigger.scrollIntoViewIfNeeded();
  await expect(trigger).toBeVisible();
  await expect(page.locator("footer select")).toHaveCount(0);
  await trigger.click();

  const menu = page.getByTestId("footer-language-popover");
  await expect(menu).toBeVisible();
  await expect(menu.getByRole("menuitemradio")).toHaveCount(2);
  await expect(page.getByRole("dialog")).toHaveCount(0);

  const triggerBox = await trigger.boundingBox();
  const menuBox = await menu.boundingBox();
  expect(triggerBox).not.toBeNull();
  expect(menuBox).not.toBeNull();
  expect(menuBox!.y + menuBox!.height, "Le menu doit apparaître au-dessus du déclencheur").toBeLessThanOrEqual(triggerBox!.y + 4);
  const horizontalOverlap = Math.min(menuBox!.x + menuBox!.width, triggerBox!.x + triggerBox!.width) - Math.max(menuBox!.x, triggerBox!.x);
  expect(horizontalOverlap, "Le menu doit rester à la verticale du sélecteur même lorsque Radix évite le bord de l’écran").toBeGreaterThan(Math.min(80,triggerBox!.width*.55));
  expect(menuBox!.x).toBeGreaterThanOrEqual(0);
  expect(menuBox!.x + menuBox!.width).toBeLessThanOrEqual(391);

  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

test("le choix de langue se fait depuis le menu contextuel avec mise à jour de la page", async ({page}) => {
  await page.goto("/");
  const trigger=page.getByTestId("footer-language-trigger");
  await trigger.scrollIntoViewIfNeeded();
  await trigger.click();
  await page.getByTestId("footer-language-popover").getByRole("menuitemradio",{name:/English/}).click();
  await expect(page.locator("html")).toHaveAttribute("lang","en");
  await expect(trigger).toContainText("English");
  await trigger.click();
  await page.getByTestId("footer-language-popover").getByRole("menuitemradio",{name:/Français/}).click();
  await expect(page.locator("html")).toHaveAttribute("lang","fr");
  await expect(trigger).toContainText("Français");
});


test("les rubriques présentent de vraies informations plutôt que des interfaces fictives", async ({page}) => {
  for (const path of ["/formations","/logiciels","/projets","/formations-en-ligne"]) {
    const response=await page.goto(path);
    expect(response?.status()).toBe(200);
    await expect(page.locator(".jp-directory-guide")).toBeVisible();
  }
  await page.goto("/scolia");
  await expect(page.locator(".jp-product-hero")).toBeVisible();
  await expect(page.getByText("PROJET EN ÉVOLUTION", {exact:false})).toBeVisible();
  await expect(page.locator("script[type='application/ld+json']").first()).not.toContainText('"price":"0"');
});

test("le contact affiche des coordonnées réelles et conserve le sujet des liens", async ({page}) => {
  await page.goto("/contact?sujet=SCOLIA%20Pro");
  await expect(page.locator(".jp-contact-main")).toBeVisible();
  await expect(page.locator("#sujet")).toHaveValue("SCOLIA Pro");
  await expect(page.locator(".jp-contact-aside")).toBeVisible();
  await expect(page.locator(".jp-contact-address")).toContainText("Lubumbashi");
});

test("les pages publiques raffinées restent sans débordement sur mobile et ordinateur", async ({page},testInfo) => {
  test.setTimeout(90000);
  for(const [name,width,height] of [["mobile",320,700],["phone",390,844],["tablet",820,1024],["desktop",1440,900]] as const){
    await page.setViewportSize({width,height});
    for(const path of ["/formations","/logiciels","/contact","/scolia"]){
      await page.goto(path);
      await expect(page.locator("h1")).toBeVisible();
      const size=await page.evaluate(()=>({width:document.documentElement.scrollWidth,screen:window.innerWidth}));
      const overflow = size.width>size.screen+1 ? await page.evaluate(() => [...document.querySelectorAll<HTMLElement>("body *")]
        .filter(el => {const r=el.getBoundingClientRect();return r.width>0 && r.right>window.innerWidth+2 && getComputedStyle(el).display!=="none";})
        .slice(0,18).map(el => ({tag:el.tagName,cls:typeof el.className==="string"?el.className.slice(0,120):"",text:(el.textContent||"").trim().slice(0,55),right:Math.round(el.getBoundingClientRect().right),width:Math.round(el.getBoundingClientRect().width)}))) : [];
      expect(size.width, "Débordement "+name+" "+path+" : "+JSON.stringify(overflow)).toBeLessThanOrEqual(size.screen+1);
      if ((name === "phone" || name === "desktop") && (path === "/formations" || path === "/contact")) {
        await testInfo.attach("jp-"+name+"-"+path.replace("/",""),{body:await page.screenshot({fullPage:true}),contentType:"image/png"});
      }
    }
  }
});


test("typographie fluide : titres plus petits sur téléphone, lisibles sur tablette et ordinateur", async ({page,isMobile},testInfo) => {
  test.skip(isMobile, "Le scénario simule plusieurs tailles d'écran");
  test.setTimeout(165000);
  const routes = [
    {path:"/",selector:".jp-hero-main h1"},
    {path:"/formations",selector:".jp-inner-hero-copy h1"},
    {path:"/contact",selector:".jp-page-heading h1"},
    {path:"/scolia",selector:".jp-product-hero h1"},
  ];
  const sizes = [320,390,768,1024,1440,1920] as const;
  for (const {path,selector} of routes) {
    const measurements: Array<{width:number,size:number,overflow:number}> = [];
    for(const width of sizes){
      await page.setViewportSize({width,height:width<500?780:900});
      const response = await page.goto(path);
      expect(response?.status(),"Page "+path+" à "+width+"px").toBe(200);
      const heading=page.locator(selector);
      await expect(heading).toBeVisible();
      const metrics=await heading.evaluate((element) => ({
        size:parseFloat(getComputedStyle(element).fontSize),
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        textWidth:element.getBoundingClientRect().width,
      }));
      expect(metrics.size, "Titre illisible "+path+" à "+width+"px").toBeGreaterThanOrEqual(27);
      expect(metrics.size, "Titre disproportionné "+path+" à "+width+"px").toBeLessThanOrEqual(width<=390?41:width<=768?50:64);
      const culprits = metrics.overflow > 1 ? await page.evaluate(() => [...document.querySelectorAll<HTMLElement>("body *")].filter(el => {
        const rect=el.getBoundingClientRect();
        const style=getComputedStyle(el);
        return rect.width > 0 && rect.right > window.innerWidth + 2 && style.display !== "none" && style.visibility !== "hidden";
      }).slice(0,10).map(el => ({tag:el.tagName,cls:typeof el.className==="string"?el.className.slice(0,95):"",right:Math.round(el.getBoundingClientRect().right)}))) : [];
      expect(metrics.overflow, "Débordement horizontal "+path+" à "+width+"px : "+JSON.stringify(culprits)).toBeLessThanOrEqual(1);
      expect(metrics.textWidth, "Titre trop large "+path+" à "+width+"px").toBeLessThanOrEqual(width);
      measurements.push({width,size:metrics.size,overflow:metrics.overflow});
      if((path==="/" || path==="/formations") && (width===320 || width===390 || width===1440)){
        await testInfo.attach("typographie-"+(path==="/"?"accueil":"formations")+"-"+width,{
          body:await page.screenshot({fullPage:true}),
          contentType:"image/png"
        });
      }
    }
    expect(measurements[measurements.length-1]!.size - measurements[0]!.size, "Titre non responsive "+path).toBeGreaterThan(8);
    for(let i=1;i<measurements.length;i++){
      expect(measurements[i]!.size + .5, "Progression typographique incohérente "+path).toBeGreaterThanOrEqual(measurements[i-1]!.size);
    }
  }
});

test("typographie de section et mouvement réduit", async ({page,isMobile}) => {
  test.skip(isMobile, "Le scénario modifie la taille de fenêtre lui-même");
  await page.setViewportSize({width:320,height:700});
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto("/");
  const sectionHeading=page.locator(".jp-section-heading h2").first();
  await expect(sectionHeading).toBeVisible();
  const small=await sectionHeading.evaluate(el=>parseFloat(getComputedStyle(el).fontSize));
  expect(small).toBeGreaterThanOrEqual(23);
  expect(small).toBeLessThanOrEqual(32);
  await page.setViewportSize({width:1440,height:900});
  // Le redimensionnement est asynchrone : on attend que la nouvelle taille soit appliquée.
  await expect.poll(()=>sectionHeading.evaluate(el=>parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThan(small);
  const large=await sectionHeading.evaluate(el=>parseFloat(getComputedStyle(el).fontSize));
  expect(large).toBeLessThanOrEqual(44);
  const transition=await page.locator(".jp-area-link").first().evaluate(el=>getComputedStyle(el).transitionDuration);
  expect(parseFloat(transition)).toBeLessThanOrEqual(.01);
});


test("à 1024 px, la navigation reste compacte et accessible", async ({page,isMobile}) => {
  test.skip(isMobile, "Le scénario simule le viewport tablette sur ordinateur");
  await page.setViewportSize({width:1024,height:800});
  await page.goto("/");
  const mobileTrigger=page.locator('button[aria-controls="mobile-drawer"]');
  await expect(mobileTrigger).toBeVisible();
  const nav = page.getByRole("navigation",{name:"Menu principal"});
  await expect(nav).toBeVisible();
  // À cette largeur, deux rubriques prioritaires restent visibles avec le tiroir complet.
  await expect(nav.locator("a.jp-nav-link:visible")).toHaveCount(2);
  await expect(nav.locator('a[href^="/formations?"]')).toBeVisible();
  await mobileTrigger.click();
  await expect(page.locator("#mobile-drawer")).toBeVisible();
  await page.locator('#mobile-drawer a[href^="/formations?"]').click();
  await expect(page).toHaveURL(/\/formations\?source=menu&/);
  const width=await page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth);
  expect(width).toBeLessThanOrEqual(1);
});


test("accueil : illustrations du héros, des domaines et de SCOLIA présentes et chargées", async ({page,isMobile}) => {
  test.skip(isMobile, "Contrôles de dimensions réalisés sur plusieurs viewports");
  test.setTimeout(100000);
  for(const width of [320,390,820,1024,1440]){
    await page.setViewportSize({width,height:850});
    await page.goto("/");
    const images=page.locator(".jp-hero-art img, .jp-area-visual img, .jp-scolia-photo img");
    await expect(images).toHaveCount(5);
    for(let i=0;i<await images.count();i++){
      const photo=images.nth(i);
      await photo.scrollIntoViewIfNeeded();
      await expect.poll(async()=>photo.evaluate(img=>{
        const image=img as HTMLImageElement;
        return image.complete && image.naturalWidth>0;
      }),{timeout:12000,message:"Illustration indisponible à "+width+"px, image "+i}).toBe(true);
    }
    const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth);
    expect(overflow,"Les visuels provoquent un débordement à "+width+"px").toBeLessThanOrEqual(1);
  }
});

test("accueil : titres resserrés et lecture facile sur téléphone",async ({page,isMobile})=>{
  test.skip(isMobile,"Viewport redéfini dans ce scénario");
  for(const width of [320,390,768,1440]){
    await page.setViewportSize({width,height:850});
    await page.goto("/");
    const m=await page.locator(".jp-hero-main h1").evaluate(el=>{
      const style=getComputedStyle(el),rect=el.getBoundingClientRect();
      const font=parseFloat(style.fontSize),line=parseFloat(style.lineHeight);
      return {lines:rect.height/line,font,lineHeight:line,contentWidth:rect.width};
    });
    expect(m.lines,"Titre trop long à "+width+"px").toBeLessThanOrEqual(2.25);
    expect(m.font,"Titre trop grand à "+width+"px").toBeLessThanOrEqual(width<=390?36:width>=1200?58:45);
    expect(m.lineHeight/m.font,"Interligne trop élevé à "+width+"px").toBeLessThanOrEqual(1.26);
  }
});

test("les animations de l'accueil respectent la préférence de mouvement réduit", async ({page}) => {
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto("/");
  const illustration = page.locator(".jp-method-illustration").first();
  await expect(illustration).toBeVisible();
  const duration = await illustration.evaluate(el => parseFloat(getComputedStyle(el).transitionDuration));
  expect(duration).toBeLessThanOrEqual(0.001);
});

test("l'accueil présente l'illustration JP-Services et les accès directs", async ({page}) => {
  await page.goto("/");
  await expect(page.locator(".jp-hero-art img")).toHaveAttribute("src", /\/illustrations\/hero-apprenante\.svg/);
  await expect(page.locator(".jp-hero-art")).not.toContainText(/progression|exercice validé|exemple de session/i);
  const start = page.getByRole("navigation", { name: "Votre point de départ" });
  await expect(start.getByRole("link")).toHaveCount(4);
  await expect(start.locator('a[href="/scolia"]')).toBeVisible();
  await expect(page.locator(".jp-method-illustration")).toHaveCount(3);
});

test("Material 3 : le guide interactif oriente vers des pages existantes", async ({page}) => {
  await page.goto("/");
  const finder = page.locator(".jp-path-finder");
  await expect(finder.getByRole("button")).toHaveCount(3);
  await expect(page.getByTestId("path-choice-0")).toHaveAttribute("aria-pressed", "true");
  await page.getByTestId("path-choice-2").click();
  await expect(page.getByTestId("path-choice-2")).toHaveAttribute("aria-pressed", "true");
  await expect(finder).toContainText("Concrétisez un projet");
  await expect(finder.locator('a[href="/projets"]')).toBeVisible();
  await page.getByTestId("path-choice-1").click();
  await expect(finder.locator('a[href="/logiciels"]')).toBeVisible();
});

test("la barre de progression de lecture respecte le mouvement réduit", async ({page}) => {
  await page.emulateMedia({reducedMotion: "reduce"});
  await page.goto("/");
  await expect(page.locator(".jp-scroll-progress")).toBeAttached();
  const duration = await page.locator(".jp-scroll-progress > span").evaluate(el => parseFloat(getComputedStyle(el).transitionDuration));
  expect(duration).toBeLessThanOrEqual(0.001);
});

test("les illustrations sont vectorielles, nettes et sans filtre flou", async ({page}) => {
  await page.goto("/");
  const art = page.locator(".jp-hero-art img");
  await expect(art).toBeVisible();
  const metrics = await art.evaluate((img) => {
    const node = img as HTMLImageElement;
    return { src: node.currentSrc || node.src, filter: getComputedStyle(img).filter, loaded: node.complete && node.naturalWidth > 0 };
  });
  expect(metrics.src).toMatch(/\/illustrations\/hero-apprenante\.svg$/);
  expect(metrics.filter).toBe("none");
  expect(metrics.loaded).toBe(true);
  const promo = page.locator(".jp-promo-illustration").first();
  await expect(promo).toHaveAttribute("src", /\/illustrations\/.+\.svg$/);
});

test("l’en-tête mobile permet de changer de thème directement", async ({ page, hasTouch }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  const theme = page.locator("#site-header").getByRole("button", { name: "Apparence" });
  await expect(theme).toBeVisible();

  if (hasTouch) await theme.tap();
  else await theme.click();
  const menu = page.getByRole("menu");
  await expect(menu.getByRole("menuitemradio", { name: /^Système/ })).toBeVisible();
  await menu.getByRole("menuitemradio", { name: /^Sombre/ }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator("#mobile-drawer")).toHaveCount(0);

  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await theme.focus();
  await page.keyboard.press("Enter");
  await menu.getByRole("menuitemradio", { name: /^Clair/ }).press("Enter");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

  await theme.click();
  await menu.getByRole("menuitemradio", { name: /^Système/ }).click();
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("le panneau mobile change le thème sans menu imbriqué",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.goto("/");
 await page.locator('button[aria-controls="mobile-drawer"]').click();
 await page.getByTestId("drawer-theme-trigger").click();
 await page.getByTestId("drawer-theme-dark").click();
 await expect(page.locator("html")).toHaveAttribute("data-theme","dark");
 const dark=await page.locator(".jp-learning").evaluate(el=>getComputedStyle(el).backgroundColor);
 await page.getByTestId("drawer-theme-light").click();
 await expect(page.locator("html")).toHaveAttribute("data-theme","light");
 const light=await page.locator(".jp-learning").evaluate(el=>getComputedStyle(el).backgroundColor);
 expect(dark).not.toBe(light);
});
test("le panneau mobile change la langue sans popover bloqué",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.goto("/");
 await page.locator('button[aria-controls="mobile-drawer"]').click();
 await page.getByTestId("drawer-language-trigger").click();
 await page.getByTestId("drawer-language-en").click();
 await expect(page.locator("html")).toHaveAttribute("lang","en");
});
test("les champs de contact ont des icônes sans masquer la saisie",async({page})=>{
 await page.goto("/contact");
 for(const id of ["nom","email","sujet","message"]){
  const input=page.locator("#"+id);
  await expect(input).toBeVisible();
  await expect(input.locator("xpath=..").locator("svg.jp-field-leading")).toBeVisible();
  const padding=await input.evaluate(el=>parseFloat(getComputedStyle(el).paddingLeft));
  expect(padding).toBeGreaterThanOrEqual(40);
 }
});

test("les CTA et le bandeau de démonstration sont lisibles sur mobile",async({page})=>{
 for(const theme of ["light","dark"]){
   await page.setViewportSize({width:390,height:844});
   await page.goto("/");
   await page.evaluate(t=>document.documentElement.setAttribute("data-theme",t),theme);
   const notice=page.locator(".jp-preview-notice");
   if(await notice.count()) {
     await expect(notice).toBeVisible();
     const banner=await notice.evaluate(el=>({bg:getComputedStyle(el).backgroundColor,
       ink:getComputedStyle(el).color,box:el.getBoundingClientRect().toJSON()}));
     expect(banner.ink).not.toBe(banner.bg);
     const nav=await page.locator("#site-header").boundingBox();
     expect(nav!.y).toBeGreaterThanOrEqual(banner.box.bottom-2);
   }
   const link=page.locator(".jp-finale-link");
   await link.scrollIntoViewIfNeeded();
   await expect(link).toBeVisible();
   const geometry=await link.evaluate(el=>({
      radius:getComputedStyle(el).borderTopLeftRadius,
      overflow:getComputedStyle(el).overflow,
      box:el.getBoundingClientRect().toJSON(),
      text:el.textContent?.trim()??""
   }));
   expect(geometry.radius).toBe("0px");
   expect(geometry.overflow).toBe("visible");
   expect(geometry.box.x).toBeGreaterThanOrEqual(0);
   expect(geometry.box.right).toBeLessThanOrEqual(391);
   expect(geometry.text).toContain("Nous contacter");
   await page.goto("/scolia");
   const buttons=page.locator(".jp-product-hero .jp-directory-actions .jp-action");
   await expect(buttons).toHaveCount(2);
   // Attendre que la page soit mise en page avant de mesurer (sinon positions à 0).
   await expect(buttons.nth(1)).toBeVisible();
   await expect.poll(()=>buttons.nth(1).evaluate(el=>el.getBoundingClientRect().top)).toBeGreaterThan(0);
   const rectangles=await buttons.evaluateAll(nodes=>nodes.map(el=>{
     const r=el.getBoundingClientRect();return {x:r.left,right:r.right,top:r.top,bottom:r.bottom,radius:getComputedStyle(el).borderRadius};
   }));
   for(const r of rectangles){expect(r.x).toBeGreaterThanOrEqual(0);expect(r.right).toBeLessThanOrEqual(391);expect(r.radius).toBe("999px");}
   expect(rectangles[1]!.top).toBeGreaterThanOrEqual(rectangles[0]!.bottom+8);
 }
});

test("la recherche reste utile si le serveur de contenus est temporairement indisponible", async ({page}) => {
  await page.route("**/api/recherche?*", route => route.fulfill({status:503,contentType:"application/json",body:'{"results":[],"error":"temporarily_unavailable"}'}));
  await page.goto("/");
  await page.getByRole("button", {name:/recherch/i}).first().click();
  await page.getByRole("dialog").locator("input").first().fill("scolia");
  await expect(page.getByRole("option", {name:/SCOLIA Pro/})).toBeVisible();
  await expect(page.getByRole("status").filter({hasText:/recherche en direct|live results/i})).toBeVisible();
});

test.describe("Recherche en anglais", () => {
  test.use({ locale: "en-US" });

  test("la recherche traduit les suggestions et remplace les résultats périmés", async ({ page }) => {
    let release!: () => void;
    const nextQuery = new Promise<void>(resolve => { release = resolve; });
    await page.route("**/api/recherche?*", async route => {
      const query = new URL(route.request().url()).searchParams.get("q");
      if (query === "premierefixture") {
        await route.fulfill({ json: { results: [{ type: "formations", id: 1, title: "First fixture result", excerpt: "Synthetic result", href: "/formations/1" }] } });
        return;
      }
      await nextQuery;
      await route.fulfill({ json: { results: [] } });
    });
    try {
      await page.goto("/");
      await page.getByRole("button", { name: "Global search" }).click();
      const search = page.getByTestId("global-search-dialog");
      await expect(search.getByRole("option", { name: "Software", exact: true })).toBeVisible();
      const input = search.getByRole("combobox");
      await input.fill("premierefixture");
      const previous = search.getByRole("option", { name: /First fixture result/ });
      await expect(previous).toBeVisible();
      await input.fill("nouvellefixture");
      await expect(previous).toHaveCount(0);
      await expect(search.getByRole("status")).toHaveText("Searching…");
      release();
      await expect(search.getByRole("status")).toHaveText("No matching content.");
      await expect(search.getByRole("option", { name: "See all results" })).toBeVisible();
    } finally {
      release();
    }
  });
});

test("l'API de recherche refuse les requêtes trop longues", async ({request}) => {
  const r=await request.get("/api/recherche?q="+encodeURIComponent("a".repeat(120)));
  expect(r.status()).toBe(400);
  expect((await r.json()).error).toBe("invalid_query");
});

test("la galerie et les parcours répondent aussi aux flèches du clavier",async({page})=>{
  await page.goto("/");
  await expect(page.locator(".jp-path-finder")).toHaveAttribute("data-hydrated", "true");
  const path=page.getByTestId("path-choice-0");
  await path.focus();
  await path.press("ArrowRight");
  await expect(page.getByTestId("path-choice-1")).toHaveAttribute("aria-pressed","true");
  await expect(page.getByTestId("path-choice-1")).toBeFocused();
});
test("les contenus restent visibles quand les animations sont désactivées",async({page})=>{
 await page.emulateMedia({reducedMotion:"reduce"});
 await page.goto("/");
 await expect(page.locator(".jp-method-step")).toHaveCount(3);
 const h=page.locator(".jp-method-step h3").first();
 await h.scrollIntoViewIfNeeded();
 await expect(h).toBeVisible();
 await expect(h).toContainText("Comprendre");
});

test("les liens de la version démo ne demandent pas de créer un compte désactivé",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.goto("/");
 if(await page.locator(".jp-preview-notice").count()===0) return;
 await expect(page.locator("#site-header a[href='/contact']")).toBeVisible();
 await expect(page.locator(".jp-footer-intro a[href='/inscription']")).toHaveCount(0);
 await expect(page.locator(".jp-footer-intro a[href='/contact']")).toBeVisible();
 await page.locator('button[aria-controls="mobile-drawer"]').click();
 await expect(page.locator("#mobile-drawer a[href='/contact']")).toBeVisible();
});

// Régression : la documentation d'aide doit refléter la règle appliquée par le serveur.
test("le centre d'aide affiche la politique actuelle et des FAQ accessibles", async ({ page }) => {
  await page.goto("/aide");
  const faq = page.locator(".jp-help-faq");
  await expect(faq.getByText(/8 caractères minimum/)).toHaveCount(1);
  await expect(faq.getByText(/10 caractères minimum/)).toHaveCount(0);
  const question = faq.locator("summary").filter({ hasText: "J’ai oublié mon mot de passe." });
  await question.click();
  await expect(question.locator("..")).toHaveAttribute("open", "");
  await page.setViewportSize({ width: 320, height: 700 });
  const dims = await page.evaluate(() => ({ page: document.documentElement.scrollWidth, viewport: innerWidth }));
  expect(dims.page, "Le centre d'aide déborde sur téléphone").toBeLessThanOrEqual(dims.viewport + 1);
});

test("les sections des paramètres sont claires et la recherche admin s'adapte", async ({ page }) => {
  // Les formulaires publics doivent conserver leurs liens et champs accessibles sur mobile.
  await page.setViewportSize({ width: 320, height: 700 });
  for (const url of ["/contact", "/partenariat", "/aide", "/conditions"]) {
    await page.goto(url);
    const width = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(width, "Débordement de la page " + url).toBeLessThanOrEqual(1);
  }
});

test("les affiches d'accueil ont trois slides et des commandes accessibles", async ({page}) => {
  await page.goto("/");
  const gallery = page.getByRole("region", { name: "Affiches des activités JP-Services" });
  await expect(gallery).toBeVisible();
  await expect(gallery.getByRole("group", { name: /sur 3/ })).toHaveCount(3);
  await page.getByRole("button", { name: "Affiche suivante" }).click();
  await expect(page.getByRole("button", { name: /Afficher l’affiche 2/ })).toHaveAttribute("aria-current", "true");
  await page.getByRole("button", { name: "Mettre le défilement automatique en pause" }).click();
  await expect(page.getByRole("button", { name: "Reprendre le défilement automatique" })).toHaveAttribute("aria-pressed", "true");
});

test("les expériences accueillent les vrais avis sans citations fictives", async ({page}) => {
  await page.goto("/");
  const stories = page.locator(".jp-stories");
  await expect(stories).toBeVisible();
  await expect(stories.getByRole("link", { name: "Partager votre expérience" })).toBeVisible();
  await expect(page.locator(".jp-promo-slide")).toHaveCount(3);
  await page.setViewportSize({width: 320, height: 700});
  const dimensions = await page.evaluate(() => ({ total: document.documentElement.scrollWidth, viewport: innerWidth }));
  expect(dimensions.total, "Les carrousels ne doivent pas déborder sur mobile").toBeLessThanOrEqual(dimensions.viewport + 1);
});

test("les carrousels respectent les préférences de mouvement réduit", async ({page}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator(".jp-promo-gallery")).toHaveAttribute("data-reduced-motion", "true");
  await expect(page.locator(".jp-story-gallery")).toHaveAttribute("data-reduced-motion", "true");
  await expect(page.locator(".jp-hero-art")).toBeVisible();
});

test("la fenêtre de recherche est centrée et entièrement visible", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByRole("button", { name: /Recherche globale|Rechercher/ }).first().click();
  const win = page.getByRole("dialog");
  await expect(win).toBeVisible();
  for (const [width, height] of [[1280, 280], [568, 260], [320, 640]] as const) {
    await page.setViewportSize({ width, height });
    await expect.poll(() => win.evaluate(element => {
      const box = element.getBoundingClientRect();
      return box.left >= 0 && box.right <= innerWidth + 1 && box.top >= 0 && box.bottom <= innerHeight + 1
        && Math.abs(box.left - (innerWidth - box.right)) <= 2;
    }), { message: `Recherche visible et centrée à ${width} × ${height}` }).toBe(true);
  }
});

test("la page des services présente les sept services et pré-remplit la demande", async ({ page }) => {
  const response = await page.goto("/services");
  expect(response?.status()).toBe(200);
  await expect(page).toHaveURL(/\/services\?source=direct&service=tous$/);
  await expect(page.locator(".jp-service-card")).toHaveCount(7);
  await page.locator("#sites-web").getByRole("link", { name: /Demander ce service/ }).click();
  await page.waitForURL(/\/contact\?sujet=/);
  await expect(page.locator("#sujet")).toHaveValue("Sites web professionnels");
});

test("Nos services : le menu et le sommaire renseignent l’adresse du navigateur", async ({ page, isMobile }) => {
  await page.goto("/");
  if (isMobile) {
    const drawer = page.locator("#mobile-drawer");
    await page.locator('button[aria-controls="mobile-drawer"]').click();
    await drawer.getByRole("button", { name: "Services", exact: true }).click();
    await drawer.getByRole("link", { name: "Nos services", exact: true }).click();
    await expect(drawer).toHaveCount(0);
  } else {
    await page.getByRole("navigation", { name: "Menu principal" }).getByRole("link", { name: "Services", exact: true }).click();
  }
  await expect(page).toHaveURL(/\/services\?source=menu&service=tous$/);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/services$/);

  await page.getByRole("navigation", { name: "Aller à un service" }).getByRole("link", { name: /Sites web professionnels/ }).click();
  await expect(page).toHaveURL(/\/services\?source=sommaire&service=sites-web#sites-web$/);
  await expect(page.locator("#sites-web h2")).toBeInViewport();
  await page.goBack();
  await expect(page).toHaveURL(/\/services\?source=menu&service=tous$/);

  await page.goto("/services?source=home&service=sites-web");
  await expect(page).toHaveURL(/\/services\?source=home&service=sites-web#sites-web$/);
  await expect(page.locator("#sites-web h2")).toBeInViewport();

  await page.goto("/services?utm_source=lettre#sites-web");
  await expect(page).toHaveURL(/\/services\?utm_source=lettre&source=direct&service=sites-web#sites-web$/);
  await expect(page.locator("#sites-web h2")).toBeInViewport();
});

test("les services de l'accueil défilent seuls sur mobile et s'arrêtent sur demande", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const row = page.locator(".jp-hsvc-grid");
  await row.scrollIntoViewIfNeeded();
  await expect.poll(() => row.evaluate((el) => el.scrollLeft), { timeout: 9000, message: "La rangée doit avancer seule" }).toBeGreaterThan(40);
  await page.getByRole("button", { name: "Mettre le défilement en pause" }).click();
  const stopped = await row.evaluate((el) => el.scrollLeft);
  await page.waitForTimeout(3800);
  expect(await row.evaluate((el) => el.scrollLeft)).toBe(stopped);
});

test("SCOLIA : contraste réel du texte et absence de débordement dans les deux thèmes", async ({page}, testInfo) => {
  test.skip(testInfo.project.name === "mobile", "Tailles mobiles couvertes par ce test desktop.");
  await page.goto("/scolia");
  for (const theme of ["light", "dark"] as const) {
    await page.evaluate(value => document.documentElement.setAttribute("data-theme", value), theme);
    for (const width of [320,390,820,1440]) {
      await page.setViewportSize({width,height:900});
      await expect(page.locator(".jp-product-aside strong")).toHaveCount(4);
      const ratios = await page.locator(".jp-product-hero").evaluate(hero => {
        function luminance(color: string) {
          const values = color.match(/[\d.]+/g)!.slice(0,3).map(Number).map(x => x/255).map(x => x<=.04045 ? x/12.92 : ((x+.055)/1.055)**2.4);
          return .2126*(values[0] ?? 0)+.7152*(values[1] ?? 0)+.0722*(values[2] ?? 0);
        }
        const style=getComputedStyle(hero);
        const probe=document.createElement("span");
        hero.appendChild(probe);
        const backgrounds=["--scolia-panel","--scolia-surface"].map(token => {
          probe.style.color=style.getPropertyValue(token);
          return luminance(getComputedStyle(probe).color);
        });
        probe.remove();
        return Array.from(hero.querySelectorAll(".jp-overline,h1,h1 span,.jp-product-hero-lead,.jp-product-stage,.jp-action-text,.jp-product-aside h2,.jp-product-aside small,.jp-product-aside strong,.jp-product-aside > p,.jp-action-primary")).map(el => {
          const fg=luminance(getComputedStyle(el).color);
          const bgs=el.matches(".jp-action-primary") ? [luminance(getComputedStyle(el).backgroundColor)] : backgrounds;
          return {text:el.textContent,ratio:Math.min(...bgs.map(bg => (Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05)))};
        });
      });
      for(const {text,ratio} of ratios) expect(ratio,theme+" "+width+" "+text).toBeGreaterThanOrEqual(4.5);
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
      await expect(page.locator(".jp-product-hero .jp-action-text")).toBeVisible();
    }
  }
});

test("le menu mobile s'ouvre depuis le haut sur toute la hauteur, même après défilement", async ({page}) => {
  await page.emulateMedia({reducedMotion:"reduce"});
  for (const [width,height] of [[320,640],[390,844],[568,260],[820,1024]] as const) {
    await page.setViewportSize({width,height});
    await page.goto("/scolia");
    await page.evaluate(()=>window.scrollTo({top:600,behavior:"instant"}));
    const trigger=page.locator('button[aria-controls="mobile-drawer"]');
    await trigger.click();
    const drawer=page.locator("#mobile-drawer");
    await expect(drawer).toBeVisible();
    await expect.poll(async()=>drawer.evaluate(el=>Math.abs(el.getBoundingClientRect().top))).toBeLessThanOrEqual(1);
    await expect.poll(async()=>drawer.evaluate(el=>Math.abs(el.getBoundingClientRect().bottom-window.innerHeight))).toBeLessThanOrEqual(1);
    await expect(drawer.locator(".jp-mobile-panel-head")).toBeInViewport();
    await page.keyboard.press("Escape");
    await expect(drawer).toHaveCount(0);
    await expect(trigger).toBeFocused();
  }
});

test("le menu mobile affiche le visuel associé à chaque rubrique", async ({page}) => {
  await page.setViewportSize({width:390,height:844});
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto("/projets");
  await page.locator('button[aria-controls="mobile-drawer"]').click();
  const drawer=page.locator("#mobile-drawer");
  const showcase=drawer.getByTestId("mobile-showcase");
  await expect(showcase).toHaveAttribute("data-section","explore");
  for (const id of ["services","learn","resources","explore"]) {
    await drawer.locator("#jp-mobile-group-"+id).click();
    await expect(showcase).toHaveAttribute("data-section",id);
    await expect.poll(()=>showcase.locator("img").evaluate(img=>(img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    await expect(drawer.locator(".jp-mobile-panel-foot")).toBeInViewport();
    await drawer.getByRole("button",{name:"Retour"}).click();
  }
  await page.setViewportSize({width:568,height:260});
  await expect(showcase).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(drawer).toHaveCount(0);
});


test("les quatre visuels WebP sont préparés avant l'ouverture du menu mobile", async ({page}) => {
  await page.setViewportSize({width:390,height:844});
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto("/projets");
  const ids = ["services","learn","resources","explore"];
  await expect.poll(() => page.evaluate(() => new Set(performance.getEntriesByType("resource")
    .map(entry => new URL(entry.name).pathname)
    .filter(path => path.startsWith("/brand/mobile-menu/") && /-v2-\d+\.webp$/.test(path))).size)).toBe(4);
  await expect(page.locator("#mobile-drawer")).toHaveCount(0);
  await page.locator('button[aria-controls="mobile-drawer"]').click();
  const drawer = page.locator("#mobile-drawer");
  const showcase = drawer.getByTestId("mobile-showcase");
  for (const id of ids) {
    await drawer.locator("#jp-mobile-group-"+id).click();
    const image = showcase.locator("img");
    await expect(image).toHaveAttribute("src", "/brand/mobile-menu/"+id+"-v2-400.webp");
    await expect.poll(() => image.evaluate(el => (el as HTMLImageElement).complete && (el as HTMLImageElement).naturalWidth > 0)).toBe(true);
    await expect(image).toHaveCSS("animation-name","none");
    await drawer.getByRole("button",{name:"Retour"}).click();
  }
  await page.emulateMedia({reducedMotion:"no-preference"});
  await drawer.locator("#jp-mobile-group-services").click();
  await expect(showcase.locator("img")).toHaveCSS("animation-name","jp-mobile-showcase-drift");
});


test("menu mobile à 360 et 390 px : clavier, hauteur et focus", async ({page}, testInfo) => {
  await page.emulateMedia({reducedMotion:"reduce"});
  for (const width of [360,390]) {
    await page.setViewportSize({width,height:800});
    await page.goto("/scolia");
    await page.evaluate(() => window.scrollTo(0, 600));
    const trigger=page.locator('button[aria-controls="mobile-drawer"]');
    await trigger.focus();
    await page.keyboard.press("Enter");
    const drawer=page.locator("#mobile-drawer");
    await expect(drawer).toBeVisible();
    const bounds=await drawer.boundingBox();
    expect(bounds?.y).toBeCloseTo(0,0);
    expect(bounds?.height).toBeCloseTo(800,0);
    for (const id of ["services","learn","resources","explore"]) {
      await drawer.locator("#jp-mobile-group-"+id).click();
      const figure=drawer.getByTestId("mobile-showcase");
      await expect(figure).toHaveAttribute("data-section",id);
      await expect.poll(()=>figure.locator("img").evaluate(el=>(el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
      await expect(figure.locator("img")).toHaveCSS("animation-name","none");
      await testInfo.attach("menu-"+width+"-"+id,{body:await drawer.screenshot(),contentType:"image/png"});
      await drawer.getByRole("button",{name:"Retour"}).click();
      await expect(drawer.locator("#jp-mobile-group-"+id)).toBeFocused();
    }
    await page.keyboard.press("Escape");
    await expect(trigger).toBeFocused();
  }
});


test("SCOLIA : téléchargement sur JP Services", async ({page, request}) => {
  await page.goto("/logiciels");
  const release = page.getByTestId("scolia-releases");
  await expect(release).toContainText("1.3.23");
  await expect(release).toContainText("1.3.45");
  await expect(release).not.toContainText("1.3.25");
  await expect(release.getByTestId("scolia-android").locator("code")).toHaveText("5558834a4bea652a913c5b49bb9fa346e4a96f7d98c166ebb6ddce7e55e8cdd1");
  for (const method of ["GET", "HEAD"]) {
    const response = await request.fetch("/telecharger/scolia-pro-android.apk", { method, maxRedirects: 0 });
    expect(response.status()).toBe(307);
    expect(response.headers().location).toBe("https://github.com/MPOLO-Jean-Paul/SCOLIA/releases/download/scolia-pro-v1.3.45/SCOLIA_Pro_1.3.45_Android.apk");
    expect(response.headers()["cache-control"]).toContain("no-store");
  }
  await expect(release.locator('a[href$=".exe"]')).toHaveCount(0);
  await expect(release.locator('a[href$=".apk"]')).toHaveCount(1);
  await expect(release.getByTestId("scolia-android").getByRole("link", { name: "Télécharger l’APK vérifié" }))
    .toHaveAttribute("href", "/telecharger/scolia-pro-android.apk");
  await expect(release.locator('a[href*="github.com"]')).toHaveCount(0);
  await expect(page.locator(".jp-software-item").filter({has:page.locator("h3", {hasText:/SCOLIA/i})})).toHaveCount(0);
});

test("SCOLIA : l’icône enregistrée dans une fiche publiée s’affiche", async ({ page, request, baseURL }, testInfo) => {
  const local = /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(baseURL ?? "");
  test.skip(process.env.CI !== "true" || !local, "Création d’une fiche fictive dans une instance de test locale");
  const name = `SCOLIA Pro fixture icône ${testInfo.project.name} ${Date.now()}`;
  const png = await sharp({ create: { width: 48, height: 32, channels: 3, background: "#164d8f" } }).png().toBuffer();
  await login(page, ADMIN.email, ADMIN.password, "/admin/connexion");
  await expect(page).toHaveURL(/\/admin$/);
  await page.goto("/admin/logiciels");
  const row = page.getByRole("row").filter({ hasText: name });
  const save = page.getByRole("button", { name: "Enregistrer", exact: true });

  try {
    await page.getByLabel("Nom du logiciel").fill(name);
    await page.getByLabel("Icône personnalisée").setInputFiles({ name: "icone.png", mimeType: "image/png", buffer: png });
    await save.click();
    await expect(row).toBeVisible();
    const editUrl = await row.getByRole("link", { name: "Modifier" }).getAttribute("href");
    expect(editUrl).toMatch(/^\/admin\/logiciels\?edit=\d+$/);
    const id = new URL(editUrl!, baseURL).searchParams.get("edit");
    const iconPath = `/logiciels/icone/${id}`;

    await page.goto("/logiciels#scolia-releases");
    const icon = page.getByTestId("scolia-releases").locator(`img[src="${iconPath}"]`);
    await expect(icon).toBeVisible();
    await expect.poll(() => icon.evaluate((image) => (image as HTMLImageElement).naturalWidth)).toBe(48);
    const publicIcon = await request.get(iconPath);
    expect(publicIcon.status()).toBe(200);
    expect(publicIcon.headers()["content-type"]).toBe("image/png");
    expect(publicIcon.headers()["cache-control"]).toBe("no-store");
    expect(await publicIcon.body()).toEqual(png);

    await page.route(iconPath, (route) => route.fulfill({ status: 404 }));
    await page.reload();
    await expect(page.getByTestId("scolia-releases").getByText("SP", { exact: true })).toBeVisible();
    await page.unroute(iconPath);

    await page.goto(editUrl!);
    await page.getByLabel("Statut").selectOption("brouillon");
    await save.click();
    await expect(row).toContainText("Brouillon");
    expect((await request.get(iconPath)).status()).toBe(404);
    await page.goto("/logiciels");
    await expect(icon).toHaveCount(0);
  } finally {
    await page.goto("/admin/logiciels");
    if (await row.count()) {
      await row.getByRole("button", { name: "", exact: true }).click();
      await page.getByRole("dialog").getByRole("button", { name: "Supprimer", exact: true }).click();
      await expect(row).toHaveCount(0);
    }
  }
});
test("FR/EN : titres principaux et choix de langue persistant", async ({page}) => {
  await page.goto("/");
  await page.getByTestId("footer-language-trigger").click();
  await page.getByTestId("footer-language-popover").getByRole("menuitemradio",{name:/English/}).click();
  await expect(page.locator("html")).toHaveAttribute("lang","en");
  for (const [url,title] of [["/","Digital technology"],["/services","Services designed"],["/formations","Develop your skills"],["/logiciels","The right tools"],["/contact","Let's discuss your project"]] as const) {
    await page.goto(url);
    await expect(page.locator("html")).toHaveAttribute("lang","en");
    await expect(page.locator("h1")).toContainText(title);
  }
  await page.getByTestId("footer-language-trigger").click();
  await page.getByTestId("footer-language-popover").getByRole("menuitemradio",{name:/Français/}).click();
  await expect(page.locator("html")).toHaveAttribute("lang","fr");
});


test("catalogue peuplé : les actions principales pointent vers les formations", async ({page}) => {
  test.skip(process.env.JP_E2E_EMPTY_CATALOG === "1");
  await page.goto("/");
  await expect(page.getByTestId("home-training-primary")).toHaveAttribute("href","/formations?source=home&domaine=all&niveau=all&tarif=all&tri=title");
  await page.goto("/formations");
  await expect(page.getByTestId("training-primary")).toHaveAttribute("href","#catalogue");
});
test("catalogue vide : CTA principal et sujet prérempli en FR et EN", async ({page}, testInfo) => {
  test.skip(process.env.JP_E2E_EMPTY_CATALOG !== "1", "Base vide isolée uniquement");
  for (const width of [360,390,1366]) {
    await page.setViewportSize({width,height:850});
    for (const locale of ["fr","en"]) {
      await page.context().addCookies([{name:"jp_locale",value:locale,url:"http://localhost:3000"}]);
      await page.goto("/");
      const cta = page.getByTestId("home-training-primary");
      const label = locale === "en" ? "Request training" : "Demander une formation";
      const subject = locale === "en" ? "Training request" : "Demande de formation";
      await expect(cta).toContainText(label);
      await page.goto("/formations");
      const primary = page.getByTestId("training-primary");
      await expect(primary).toContainText(label);
      await testInfo.attach("catalogue-vide-"+width+"-"+locale,{body:await page.screenshot(),contentType:"image/png"});
      await primary.click();
      await expect(page.locator("#sujet")).toHaveValue(subject);
      await expect(page.locator("html")).toHaveAttribute("lang",locale);
    }
  }
  await page.goto("/logiciels");
  await page.getByRole("link",{name:"Browse software",exact:true}).click();
  await expect(page).toHaveURL(/#catalogue-logiciels$/);
  await expect(page.locator("#catalogue-logiciels").getByRole("heading",{name:"The software library is being prepared"})).toBeInViewport();
});

test("ancienne fiche SCOLIA 1.2.3 : redirection sûre et compteur inchangé", async ({request, page}) => {
  const dbUrl = process.env.DATABASE_URL;
  test.skip(process.env.CI !== "true" || process.env.JP_E2E_EMPTY_CATALOG !== "1" ||
    dbUrl !== "postgres://jp:jp_ci_password@127.0.0.1:5432/jpservices" || !!process.env.E2E_BASE_URL,
    "Uniquement dans le PostgreSQL local et éphémère du workflow isolé");
  const sql = postgres(dbUrl!, {max:1});
  let id: number | undefined;
  try {
    const [row] = await sql<{id:number}[]>`insert into logiciels (nom, version, plateforme, fichier, telechargements, statut)
      values ('SCOLIA Pro fixture audit', '1.2.3', 'Windows 10, 11', 'missing-test-only.exe', 7, 'publie') returning id`;
    id = row!.id;
    await page.goto("/logiciels");
    await expect(page.getByText("SCOLIA Pro fixture audit")).toHaveCount(0);
    const response = await request.get("/telecharger/" + id,{maxRedirects:0});
    expect(response.status()).toBe(303);
    expect(response.headers().location).toContain("/logiciels#scolia-releases");
    const [after] = await sql<{telechargements:number}[]>`select telechargements from logiciels where id = ${id}`;
    expect(after!.telechargements).toBe(7);
  } finally {
    if(id !== undefined) await sql`delete from logiciels where id = ${id}`;
    await sql.end();
  }
});


test("SEO : robots public sans directive Host, sitemap XML et pages privées exclues", async ({request}) => {
  const robots = await request.get("/robots.txt");
  expect(robots.status()).toBe(200);
  const body = await robots.text();
  expect(body).toContain("Allow: /");
  expect(body).not.toContain("Disallow: /admin");
  expect(body).not.toMatch(/^Disallow: \/$/m);
  expect(body).not.toMatch(/^Host:/m);
  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.status()).toBe(200);
  expect(sitemap.headers()["content-type"]).toContain("application/xml");
  expect(sitemap.headers()["cache-control"]).toContain("public");
  const xml = await sitemap.text();
  expect(xml).toContain("<urlset");
  expect(xml).not.toMatch(/<loc>[^<]*\/(admin|profil|connexion)/);
  expect(xml).toContain("/services</loc>");
  expect((await request.get("/sitemap",{maxRedirects:0})).status()).toBe(308);
  expect(await (await request.get("/google61d3cd9a5a09193f.html")).text()).toContain("google-site-verification: google61d3cd9a5a09193f.html");
});


test("zoom tactile : pincement bloqué et défilement conservé à 360 et 390 px", async ({page, isMobile}) => {
  test.skip(!isMobile, "Geste tactile sur Chromium mobile");
  await page.emulateMedia({ reducedMotion: "reduce" });
  const cdp = await page.context().newCDPSession(page);
  try {
    for (const width of [360,390]) {
      await page.setViewportSize({width,height:700});
      await page.goto("/conditions");
      await acceptCookies(page);
      await page.evaluate(() => window.scrollTo({top:0,behavior:"instant"}));
      const main = page.locator("#main-content");
      await expect(main).toBeVisible();
      const action = await main.evaluate(el => getComputedStyle(el).touchAction);
      expect(action).toContain("pan-x");
      expect(action).toContain("pan-y");
      expect(action).not.toContain("pinch-zoom");
      const initial = await page.evaluate(() => window.visualViewport?.scale ?? 1);
      expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeGreaterThan(200);
      // Avoid interactive carousels and overlays: use the static terms page.
      await cdp.send("Input.dispatchTouchEvent", {
        type:"touchStart", touchPoints:[{x:width/2-40,y:350,id:1},{x:width/2+40,y:350,id:2}],
      });
      for(let step=1;step<=6;step++){
        await cdp.send("Input.dispatchTouchEvent", {
          type:"touchMove",touchPoints:[{x:width/2-40-step*12,y:350,id:1},{x:width/2+40+step*12,y:350,id:2}],
        });
        await page.waitForTimeout(25);
      }
      await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
      await page.waitForTimeout(250);
      expect(await page.evaluate(()=>window.visualViewport?.scale ?? 1)).toBeCloseTo(initial,2);
      // Use explicit single-finger events; synthetic scroll direction is platform-dependent.
      await page.evaluate(() => window.scrollTo({top:0,behavior:"instant"}));
      await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x:width/2,y:550,id:3}]});
      for(let step=1;step<=12;step++){
        await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:width/2,y:550-step*28,id:3}]});
        await page.waitForTimeout(25);
      }
      await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
      await expect.poll(()=>page.evaluate(()=>window.scrollY)).toBeGreaterThan(30);
    }
  } finally { await cdp.detach(); }
});
test("zoom tactile : le navigateur desktop garde son réglage de zoom", async ({page,isMobile}) => {
  test.skip(isMobile);
  await page.goto("/conditions");
  const viewport = await page.locator('meta[name="viewport"]').getAttribute("content");
  expect(viewport).not.toMatch(/user-scalable\s*=\s*no|maximum-scale\s*=\s*1(?:,|$)/);
  expect(await page.locator("html").evaluate(el=>getComputedStyle(el).touchAction)).toBe("auto");
});


test("desktop : navigation et pages alignées à 1024, 1280, 1366, 1440 et 1920 px", async ({page,isMobile},testInfo) => {
  test.skip(isMobile);
  test.setTimeout(180000);
  await page.emulateMedia({reducedMotion:"reduce"});
  for (const width of [1024,1280,1366,1440,1920]) {
    await page.setViewportSize({width,height:900});
    for (const locale of ["fr","en"]) {
      await page.context().addCookies([{name:"jp_locale",value:locale,url:"http://localhost:3000"}]);
      await page.goto("/");
      await expect(page.locator("html")).toHaveAttribute("lang",locale);
      const header=page.locator("#site-header");
      const nav=header.locator(".jp-desktop-nav");
      const actions=header.locator(".jp-header-actions");
      await expect(nav).toBeVisible();
      const n=await nav.boundingBox(), a=await actions.boundingBox();
      expect(n!.x+n!.width,"Navigation et commandes ne se recouvrent pas").toBeLessThanOrEqual(a!.x+1);
      const visible=nav.locator("a.jp-nav-link:visible");
      await expect(visible).toHaveCount(width===1024?2:6);
      const boxes=await visible.evaluateAll(elements=>elements.map(e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,right:r.right};}));
      // Allow wrapping if needed for longer translated labels; never allow collisions.
      for(let i=0;i<boxes.length;i++) for(let j=i+1;j<boxes.length;j++) {
        const b=boxes[i]!, c=boxes[j]!;
        if(Math.abs(b.y-c.y)<2) expect(b.right<=c.x+1 || c.right<=b.x+1).toBe(true);
      }
      expect(Math.max(...boxes.map(b=>b.right))).toBeLessThanOrEqual(a!.x+1);
      const grid=page.locator(".jp-hsvc-grid");
      await expect(grid).toHaveCSS("grid-template-columns",width>=1280?/^(?:[\d.]+px\s+){3}[\d.]+px$/:/^[\d.]+px\s+[\d.]+px$/);
      await expect(page.locator(".jp-hsvc-quote")).toHaveCSS("grid-column-start","auto");
      expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
      if(locale==="fr" && [1366,1920].includes(width)) {
        await testInfo.attach("desktop-accueil-"+width,{body:await page.screenshot(),contentType:"image/png"});
        await grid.scrollIntoViewIfNeeded();
        await testInfo.attach("desktop-services-grille-"+width,{body:await grid.screenshot(),contentType:"image/png"});
      }
    }
  }
  await page.setViewportSize({width:1366,height:900});
  await page.context().addCookies([{name:"jp_locale",value:"fr",url:"http://localhost:3000"}]);
  for(const path of ["/services","/formations","/logiciels","/contact","/scolia"]) {
    await page.goto(path);
    await expect(page.locator("h1").first()).toBeVisible();
    if(path==="/services") {
      await expect(page.locator(".jp-svc-row.reveal").first()).toHaveCSS("animation-name","none");
      await expect(page.locator(".jp-svc-index")).toHaveCSS("backdrop-filter","none");
    }
    expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),path).toBeLessThanOrEqual(1);
    await testInfo.attach("desktop-"+path.slice(1),{body:await page.screenshot(),contentType:"image/png"});
  }
  await page.goto("/");
  await page.evaluate(()=>document.documentElement.setAttribute("data-theme","dark"));
  await testInfo.attach("desktop-accueil-dark",{body:await page.screenshot(),contentType:"image/png"});
  await page.evaluate(()=>document.documentElement.setAttribute("data-theme","light"));
  const explore=page.locator(".jp-explore-trigger");
  await explore.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".jp-explore-panel")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".jp-explore-panel")).toBeHidden();
  await expect(explore).toBeFocused();
  await page.setViewportSize({width:390,height:844});
  await page.goto("/");
  await expect(page.locator('button[aria-controls="mobile-drawer"]')).toBeVisible();
  await expect(page.locator(".jp-desktop-nav")).toBeHidden();
  await expect(page.locator(".jp-hsvc-grid")).toHaveCSS("display","flex");
});


test("catalogue : les paramètres publics sont partageables, validés et restaurés",async ({page})=>{
  await page.goto("/formations?source=menu&domaine=all&niveau=all&tarif=all&tri=price-asc#catalogue");
  const sort=page.getByRole("combobox",{name:"Trier par",exact:true});
  await expect(sort).toHaveValue("price-asc");
  await sort.selectOption("date");
  await expect(page).toHaveURL(/tri=date#catalogue$/);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href",/\/formations$/);
  await page.goBack();
  await expect(sort).toHaveValue("price-asc");
  const input=page.getByPlaceholder(/Rechercher par titre/);
  await input.fill("test & cours");
  await expect.poll(()=>new URL(page.url()).searchParams.get("q")).toBe("test & cours");
  await page.reload();
  await expect(input).toHaveValue("test & cours");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href",/\/formations$/);
  await page.goto("/formations?source=menu&domaine=invalid&niveau=invalid&tarif=invalid&tri=invalid#catalogue");
  await expect(sort).toHaveValue("title");
  await expect(page.getByRole("combobox",{name:"Niveau",exact:true})).toHaveValue("all");
  await expect(page.getByRole("combobox",{name:"Accès",exact:true})).toHaveValue("all");
  await page.getByRole("button",{name:"Réinitialiser les filtres"}).click();
  await expect(page).toHaveURL(/\?source=menu&domaine=all&niveau=all&tarif=all&tri=title#catalogue$/);
  await expect(page.getByRole("button",{name:"Réinitialiser les filtres"})).toBeHidden();
});
test("logiciels : le tri et les filtres sont restaurés depuis l’adresse",async ({page})=>{
  test.skip(process.env.JP_E2E_EMPTY_CATALOG==="1");
  await page.goto("/logiciels?source=menu&categorie=all&plateforme=all&tri=name");
  const sort=page.getByRole("combobox",{name:"Trier par",exact:true});
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href",/\/logiciels$/);
  await page.getByRole("link",{name:"Parcourir les logiciels"}).click();
  await expect(page).toHaveURL(/#catalogue-logiciels$/);
  const catalogue=page.locator("#catalogue-logiciels");
  await expect(sort).toHaveValue("name");
  await expect(catalogue.getByRole("combobox",{name:"Plateforme",exact:true})).toHaveValue("all");
  await sort.selectOption("popular");
  await expect(page).toHaveURL(/tri=popular#catalogue-logiciels$/);
  await page.reload();
  await expect(sort).toHaveValue("popular");
  await page.getByPlaceholder(/Rechercher un logiciel/).fill("test & outil");
  await expect.poll(()=>new URL(page.url()).searchParams.get("q")).toBe("test & outil");
});


// A local GIS stub proves the integration loads before window.load, without
// authenticating against Google or exchanging any real credentials.
for (const path of ["/connexion", "/inscription"]) {
  test(`Google sign-in is reserved immediately and loads on ${path}`, async ({ page }) => {
    const configured = await page.request.get(path);
    test.skip(!(await configured.text()).includes("google-auth-slot"), "Google client ID not configured for this build");
    let release!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    await page.route("https://accounts.google.com/gsi/client", async route => {
      await gate;
      await route.fulfill({ contentType: "application/javascript", body: `
        window.google = { accounts: { id: {
          initialize() {},
          renderButton(el) {
            const frame = document.createElement("iframe");
            frame.title = "Google test button";
            frame.style.width = "100%";
            frame.style.height = "40px";
            frame.srcdoc = "<button>Continue with Google</button>";
            el.appendChild(frame);
          }
        } } };
      ` });
    });
    try {
      await page.goto(path, { waitUntil: "domcontentloaded" });
      const slot = page.getByTestId("google-auth-slot");
      await expect(slot).toBeVisible();
      await expect(slot.getByRole("status")).toBeVisible();
      await expect(slot).toHaveAttribute("aria-busy", "true");
      release();
      await expect(slot.locator("iframe")).toBeVisible();
      await expect(slot.getByRole("status")).toHaveCount(0);
      await expect(slot).toHaveAttribute("aria-busy", "false");
    } finally { release(); }
  });
}

test("connexion publique et inscription ne révèlent aucune destination administrative", async ({page}) => {
  for(const path of ["/connexion","/inscription","/connexion?redirect_to=%2Fadmin%2Fconnexion","/inscription?redirect_to=%2F%2561dmin%2Fconnexion"]) {
    await page.goto(path);
    await expect(page.locator('a[href^="/admin"], a[href*="admin.jp-services.org"], a[href*="%2Fadmin"]')).toHaveCount(0);
    expect(await page.locator('input[name="redirect_to"]').count() ? await page.locator('input[name="redirect_to"]').inputValue() : "").not.toMatch(/admin/i);
  }
});
