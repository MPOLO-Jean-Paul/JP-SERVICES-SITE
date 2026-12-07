import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ShoppingBag } from "lucide-react";
import { PageHeader } from "@/components/site/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { listProduits } from "@/server/services/content";
import { excerpt, formatPrice, uploadedImage } from "@/lib/utils";
import { Cover } from "@/components/visuals/cover";
import { pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";
export const metadata: Metadata = pageMetadata({ title: "Produits", description: "Produits et prestations proposés par JP-Services.", path: "/produits" });

export default async function ProduitsPage() {
  const produits = await listProduits().catch(() => []);
  return (
    <>
      <PageHeader title="Produits et prestations" icon={ShoppingBag} text="Les produits, équipements et prestations proposés par JP-Services. Contactez-nous pour un devis personnalisé." />
      <section className="jp-interior-section"><div className="shell">
        {produits.length ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {produits.map((product) => (
              <article key={product.id} className="card card-hover jp-interior-card flex flex-col overflow-hidden">
                <div className="relative aspect-[4/3]">
                  {uploadedImage(product.imageUrl) ? <Image src={uploadedImage(product.imageUrl)!} alt="" fill sizes="(min-width: 1024px) 33vw, 100vw" className="object-cover" /> : <Cover seed={product.id} palette="logiciel" label="Produit" className="absolute inset-0" />}
                </div>
                <div className="flex flex-1 flex-col p-5 sm:p-6">
                  <h2 className="h3">{product.nom}</h2>
                  <p className="mb-4 mt-2 flex-1 text-sm leading-relaxed text-copy">{excerpt(product.description, 140)}</p>
                  <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t pt-3">
                    <strong className="text-lg">{formatPrice(product.prix)}</strong>
                    <Link href={`/contact?sujet=${encodeURIComponent("Produit : " + product.nom)}`} className="jp-wrap-button inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary hover:underline" aria-label={`Demander un devis pour ${product.nom}`}>
                      Demander <ArrowRight className="size-4" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : <EmptyState icon={ShoppingBag} title="Aucun produit publié pour le moment" text="Découvrez nos formations et nos logiciels en attendant les prochaines offres." action={<Link href="/logiciels" className={buttonVariants()}>Voir les logiciels</Link>} />}
      </div></section>
    </>
  );
}
