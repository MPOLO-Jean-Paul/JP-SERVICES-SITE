import {describe,it,expect} from "vitest";
import {catalogueHref,catalogueQuery,queryChoice,TRAINING_DEFAULTS,SOFTWARE_DEFAULTS} from "@/lib/catalogue-url";
describe("public catalogue URLs",()=>{
  it("uses actual filter names, keeps other routes canonical",()=>{
    expect(catalogueHref("/formations","menu")).toBe("/formations?source=menu&domaine=all&niveau=all&tarif=all&tri=title");
    expect(catalogueHref("/logiciels","home")).toBe("/logiciels?source=home&categorie=all&plateforme=all&tri=recent");
    expect(catalogueHref("/admin","menu")).toBe("/admin");
    expect(catalogueHref("/contact?sujet=Devis","menu")).toBe("/contact?sujet=Devis");
  });
  it("encodes special characters and ignores unknown patch keys",()=>{
    const p=new URLSearchParams(catalogueQuery("?source=menu",TRAINING_DEFAULTS,{q:"test & cours",tri:"date",secret:"never"}));
    expect(p.get("source")).toBe("menu");
    expect(p.get("q")).toBe("test & cours");
    expect(p.get("tri")).toBe("date");
    expect(p.has("secret")).toBe(false);
    expect(p.get("tarif")).toBe("all");
  });
  it("normalises invalid choices and clears the optional search term",()=>{
    expect(queryChoice("invalid",["recent","popular"],"recent")).toBe("recent");
    const p=new URLSearchParams(catalogueQuery("?q=test&source=home",SOFTWARE_DEFAULTS,{...SOFTWARE_DEFAULTS,q:""}));
    expect(p.has("q")).toBe(false);
    expect(p.get("source")).toBe("home");
    expect(p.get("tri")).toBe("recent");
  });
});
