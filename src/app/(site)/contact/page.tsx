import { getLocale } from "next-intl/server";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowDown, ArrowUpRight, Mail, MapPin, Phone } from "lucide-react";
import { WhatsApp } from "@/components/brand/social-icons";
import { PageHeader } from "@/components/site/page-header";
import { buttonVariants } from "@/components/ui/button";
import { getSettings } from "@/server/services/settings";
import { pageMetadata, jsonLd, SITE_URL } from "@/lib/seo";
import { ContactForm } from "./contact-form";

export const dynamic = "force-dynamic";
export const metadata: Metadata = pageMetadata({
  title: "Contact",
  description: "Contactez JP-Services à Lubumbashi pour vos demandes de formation, de logiciels ou de projets numériques.",
  path: "/contact",
});

export default async function ContactPage({ searchParams }: { searchParams: Promise<{ sujet?: string; jp_campaign?: string; utm_source?: string }>  }) {
  const locale = await getLocale();
  const tr = (fr: string, en: string) => locale === "en" ? en : fr;
  const [s, params] = await Promise.all([getSettings(), searchParams]);
  const subject = typeof params.sujet === "string" ? params.sujet.slice(0, 180) : "";
  const phone = (s.contact_telephone ?? "").trim();
  const whatsapp = (s.contact_whatsapp ?? "").replace(/\D/g, "");
  const email = (s.contact_email ?? "").trim();
  const location = (s.contact_adresse ?? "").trim();

  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd({
      "@type": "ContactPage",
      url: SITE_URL + "/contact",
      mainEntity: { "@type": "Organization", name: "JP-Services", email, ...(phone ? { telephone: phone } : {}), ...(location ? { address: location } : {}) },
    })} />
    <PageHeader locale={locale} title={tr("Parlons de votre projet.", "Let's discuss your project.")} text={tr("Une question sur une formation, une solution numérique ou un partenariat ? Présentez-nous votre besoin.", "Have a question about training, a digital solution or a partnership? Tell us what you need.")}
      actions={<a className={buttonVariants({ size: "lg", className: "jp-wrap-button" })} href="#formulaire-contact">{tr("Accéder au formulaire", "Go to the contact form")} <ArrowDown aria-hidden /></a>} />
    <section className="jp-contact-section">
      <div className="shell jp-contact-layout">
        <div className="jp-contact-main" id="formulaire-contact">
          <h2>{tr("Écrivez-nous.", "Write to us.")}</h2>
          <p>{tr("Indiquez le sujet, le résultat recherché et les détails utiles à votre demande.", "Include the subject, your desired outcome and any relevant details.")}</p>
          <div className="jp-contact-form"><ContactForm initialSubject={subject} campaign={typeof params.jp_campaign==="string"?params.jp_campaign.slice(0,15):""} source={typeof params.utm_source==="string"?params.utm_source.slice(0,24):""}/></div>
        </div>
        <aside className="jp-contact-aside" aria-labelledby="contact-coordinates">
          <h2 id="contact-coordinates">{tr("Les coordonnées.", "Contact details.")}</h2>
          <p>{tr("JP-SERVICES est basé à Lubumbashi, en République démocratique du Congo.", "JP-SERVICES is based in Lubumbashi, Democratic Republic of the Congo.")}</p>
          <div className="jp-contact-lines">
            {email && <a href={"mailto:" + email} className="jp-contact-line">
              <Mail size={19} aria-hidden="true"/>
              <span><small>{tr("Adresse e-mail", "Email address")}</small><strong>{email}</strong></span>
              <ArrowUpRight size={16} aria-hidden="true"/>
            </a>}
            {phone && <a href={"tel:" + phone.replace(/\s+/g, "")} className="jp-contact-line">
              <Phone size={19} aria-hidden="true"/>
              <span><small>{tr("Téléphone", "Phone")}</small><strong>{phone}</strong></span>
              <ArrowUpRight size={16} aria-hidden="true"/>
            </a>}
            {whatsapp && <a href={"https://wa.me/" + whatsapp} target="_blank" rel="noopener noreferrer" className="jp-contact-line">
              <WhatsApp className="size-[19px]" />
              <span><small>{tr("Messagerie", "Messaging")}</small><strong>{tr("Écrire sur WhatsApp", "Message on WhatsApp")}</strong></span>
              <ArrowUpRight size={16} aria-hidden="true"/>
            </a>}
            <div className="jp-contact-line jp-contact-address">
              <MapPin size={19} aria-hidden="true"/>
              <span><small>{tr("Localisation", "Location")}</small><strong>{location || tr("Lubumbashi, RDC", "Lubumbashi, DRC")}</strong></span>
            </div>
          </div>
          <Link href="/a-propos" className="jp-inline-link mt-5">{tr("Découvrir JP-Services", "Explore JP-Services")} <ArrowUpRight size={16} aria-hidden /></Link>
        </aside>
      </div>
    </section>
  </>;
}
