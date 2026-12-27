"use client";
import { useEffect, useMemo, useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ExternalLink, LogOut, Menu, Search, X } from "lucide-react";
import { ADMIN_NAV, type AdminNavItem } from "@/lib/admin-nav";
import { LogoMark } from "@/components/brand/logo";
import { Avatar } from "@/components/ui/avatar";
import { ThemeMenu } from "@/components/site/theme-menu";
import { AdminIcon } from "./icon";

function normalize(value: string) {
  return value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("fr");
}

function matchesPath(pathname: string, href: string) {
  return pathname === href || (href !== "/admin" && pathname.startsWith(href + "/"));
}

export function AdminSidebar({ user, logoutAction, publicSiteHref }: { user: { displayName: string; email: string; photoProfil: string }; logoutAction: () => Promise<void>; publicSiteHref: string }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [drawerElement, setDrawerElement] = useState<HTMLDivElement | null>(null);
  const [seenPath, setSeenPath] = useState(pathname);

  if (seenPath !== pathname) {
    setSeenPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1024px)");
    const closeOnDesktop = (event: MediaQueryListEvent) => {
      if (event.matches) {
        setOpen(false);
        setQuery("");
      }
    };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);

  const groups = useMemo(() => {
    const terms = normalize(query.trim()).split(/\s+/).filter(Boolean);
    const grouped: Record<string, AdminNavItem[]> = {};
    for (const item of ADMIN_NAV) {
      const searchable = normalize(`${item.label} ${item.description} ${item.group}`);
      if (terms.every(term => searchable.includes(term))) (grouped[item.group] ??= []).push(item);
    }
    return Object.entries(grouped);
  }, [query]);
  const current = ADMIN_NAV.find(item => matchesPath(pathname, item.href));

  function updateDrawer(isOpen: boolean) {
    setOpen(isOpen);
    if (!isOpen) setQuery("");
  }

  function renderSidebar(mobile: boolean) {
    const close = mobile ? () => updateDrawer(false) : undefined;
    return (
      <div className="jp-admin-sidebar">
        <div className="jp-admin-sidebar-head">
          <Link href="/admin" onClick={close} className="jp-admin-sidebar-brand">
            <LogoMark className="size-8 shrink-0" />
            <span>JP-Services<small>Administration</small></span>
          </Link>
          <ThemeMenu className="shrink-0" portalContainer={mobile ? drawerElement : undefined} />
          {mobile ? (
            <DialogPrimitive.Close className="jp-admin-icon-button" aria-label="Fermer le menu d’administration">
              <X aria-hidden className="size-5" />
            </DialogPrimitive.Close>
          ) : null}
        </div>
        <div className="jp-admin-sidebar-search">
          <label className="relative block">
            <span className="sr-only">Rechercher une rubrique</span>
            <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <input value={query} onChange={event => setQuery(event.target.value)} placeholder="Rechercher une rubrique…" className="field min-h-11 pl-9 text-sm" />
          </label>
        </div>
        <nav className="jp-admin-sidebar-nav" aria-label="Administration" tabIndex={0}>
          {groups.map(([group, items]) => (
            <div key={group} className="jp-admin-nav-group">
              <p>{group}</p>
              <ul>{items.map(item => (
                <li key={item.href}>
                  <Link href={item.href} onClick={close} aria-current={matchesPath(pathname, item.href) ? "page" : undefined}>
                    <AdminIcon name={item.icon} className="size-4 shrink-0" />{item.label}
                  </Link>
                </li>
              ))}</ul>
            </div>
          ))}
          {!groups.length ? <p className="p-3 text-sm text-copy" role="status">Aucune rubrique trouvée. Modifiez votre recherche.</p> : null}
        </nav>
        <div className="jp-admin-sidebar-footer">
          <div className="jp-admin-profile" data-testid="admin-sidebar-profile">
            <Avatar name={user.displayName} src={user.photoProfil} size={36} />
            <div className="min-w-0">
              <p className="text-sm font-semibold">{user.displayName}</p>
              <p className="text-xs text-muted">{user.email}</p>
            </div>
          </div>
          <div className="jp-admin-account-actions">
            <Link href={publicSiteHref} onClick={close}><ExternalLink aria-hidden className="size-4 shrink-0" />Voir le site</Link>
            <form action={logoutAction}>
              <button type="submit"><LogOut aria-hidden className="size-4 shrink-0" />Se déconnecter</button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <DialogPrimitive.Root open={open} onOpenChange={updateDrawer}>
        <header className="jp-admin-mobile-bar lg:hidden">
          <DialogPrimitive.Trigger asChild>
            <button type="button" className="jp-admin-icon-button" aria-label="Ouvrir le menu d’administration"
              aria-controls="jp-admin-mobile-menu" aria-expanded={open}>
              <Menu className="size-5" aria-hidden="true" />
            </button>
          </DialogPrimitive.Trigger>
          <div className="min-w-0">
            <Link href="/admin" className="block text-xs font-medium text-copy">Administration</Link>
            <p className="text-sm font-semibold">{current?.label ?? "JP-Services"}</p>
          </div>
        </header>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-[100] bg-[#091426]/60 lg:hidden" />
          <DialogPrimitive.Content ref={setDrawerElement} id="jp-admin-mobile-menu" className="jp-admin-mobile-panel lg:hidden">
            <DialogPrimitive.Title className="sr-only">Menu d’administration</DialogPrimitive.Title>
            <DialogPrimitive.Description className="sr-only">Choisissez une rubrique de la console JP-Services.</DialogPrimitive.Description>
            {renderSidebar(true)}
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
      <aside className="jp-admin-desktop-sidebar sticky top-0 hidden h-dvh w-72 shrink-0 lg:block" aria-label="Navigation de la console">
        {renderSidebar(false)}
      </aside>
    </>
  );
}
