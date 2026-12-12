"use client";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useLocale } from "next-intl";
import { Check, ShieldCheck } from "lucide-react";

/** Panneau gauche des pages de compte : un message et une illustration adaptés à chaque étape. */
type Aside = { kicker: string; title: string; text: string; image: string; points?: string[]; steps?: string[]; note?: string };

const CONTENT: Record<"login" | "signup" | "recovery", Aside> = {
  login: {
    kicker: "Espace membre",
    title: "Heureux de vous revoir.",
    text: "Retrouvez en un instant tout ce qui concerne votre parcours chez JP-Services.",
    image: "/illustrations/apprendre-partout.svg",
    points: ["Vos formations et votre planning", "Vos notifications et sessions en direct", "Vos projets et le forum d’entraide"],
  },
  signup: {
    kicker: "Gratuit et sans engagement",
    title: "Rejoignez la communauté JP-Services.",
    text: "Un seul compte pour apprendre, suivre vos inscriptions et échanger avec d’autres passionnés du numérique.",
    image: "/illustrations/a-propos-equipe.svg",
    points: ["Inscription aux formations et suivi du planning", "Alertes dès l’ouverture de nouvelles sessions", "Accès au forum d’entraide et aux projets"],
  },
  recovery: {
    kicker: "Sécurité du compte",
    title: "Retrouvez l’accès en toute sécurité.",
    text: "Quelques secondes suffisent pour choisir un nouveau mot de passe.",
    image: "/illustrations/aide-questions.svg",
    steps: ["Indiquez l’adresse e-mail de votre compte", "Saisissez le code reçu par e-mail", "Choisissez un nouveau mot de passe"],
    note: "JP-Services ne vous demandera jamais votre mot de passe, par e-mail, téléphone ou messagerie.",
  },
};

const EN: Record<keyof typeof CONTENT, Partial<Aside>> = {
  login: {
    kicker: "Member area", title: "Welcome back.",
    text: "Find everything related to your learning and projects in one place.",
    points: ["Your courses and schedule", "Your alerts and live sessions", "Your projects and the help forum"],
  },
  signup: {
    kicker: "Free account", title: "Join the JP-Services community.",
    text: "Use one account to learn, track enrolments and connect with other members.",
    points: ["Enrol in courses and follow your schedule", "Get alerts when new sessions open", "Access the forum and your projects"],
  },
  recovery: {
    kicker: "Account security", title: "Recover access to your account.",
    text: "Use your email address to set a new password.",
    steps: ["Enter your account email address", "Enter the code sent by email", "Choose a new password"],
    note: "Keep your password private. Use the recovery form to regain access.",
  },
};

function pick(pathname: string): keyof typeof CONTENT {
  if (pathname.startsWith("/inscription") || pathname.startsWith("/activation")) return "signup";
  if (pathname.startsWith("/mot-de-passe")) return "recovery";
  return "login";
}

export function AuthAside({ badge, title }: { badge?: string; title?: string }) {
  const page = pick(usePathname());
  const en = useLocale() === "en";
  const base = CONTENT[page];
  const c = en ? { ...base, ...EN[page] }
    : page === "login" ? { ...base, kicker: badge || base.kicker, title: title || base.title } : base;
  return (
    <div className="max-w-md">
      <p className="jp-auth-kicker">{c.kicker}</p>
      <h2 className="mt-5 text-[clamp(32px,3vw,46px)] font-semibold leading-[1.12] tracking-[-.045em] text-white">{c.title}</h2>
      <p className="mt-5 max-w-sm text-[15px] leading-7 text-[#c1cce0]">{c.text}</p>
      {c.points ? (
        <ul className="mt-7 grid gap-3">
          {c.points.map((p) => (
            <li key={p} className="flex items-center gap-3 text-[14.5px] text-white/85"><span className="jp-auth-check"><Check aria-hidden className="size-3.5" /></span>{p}</li>
          ))}
        </ul>
      ) : null}
      {c.steps ? (
        <ol className="mt-7 grid gap-3">
          {c.steps.map((s, i) => (
            <li key={s} className="flex items-center gap-3 text-[14.5px] text-white/85"><span className="jp-auth-step-dot">{i + 1}</span>{s}</li>
          ))}
        </ol>
      ) : null}
      <Image src={c.image} width={400} height={400} alt="" unoptimized className="mt-7 h-auto w-[min(100%,188px)]" />
      {c.note ? <p className="mt-6 flex max-w-sm items-start gap-2 text-[12.5px] leading-5 text-white/55"><ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0" />{c.note}</p> : null}
    </div>
  );
}
