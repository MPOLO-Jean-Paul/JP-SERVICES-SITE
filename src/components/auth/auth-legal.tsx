"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function AuthLegal({ en }: { en: boolean }) {
  const pathname = usePathname();
  const registration = pathname?.replace(/\/$/, "") === "/inscription";
  const links: Array<[string, string]> = [
    ["/cookies", "Cookies"],
    ["/aide", en ? "Help centre" : "Centre d’aide"],
  ];
  if (!registration) {
    links.unshift(
      ["/conditions", en ? "Terms of use" : "Conditions d’utilisation"],
      ["/confidentialite", en ? "Privacy policy" : "Politique de confidentialité"],
    );
  }
  return (
    <nav aria-label={en ? "Account policies and help" : "Informations et aide sur le compte"} className="jp-auth-legal">
      {links.map(([href, label]) => <Link key={href} href={href}>{label}</Link>)}
    </nav>
  );
}
