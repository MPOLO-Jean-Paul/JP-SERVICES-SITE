"use client";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations, useLocale } from "next-intl";
import { useTheme } from "next-themes";
import { locales, localeLabels } from "@/i18n/config";
import { setLocale } from "@/server/actions/locale";
import { MaterialIcon } from "@/components/ui/material-symbol";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import * as Popover from "@radix-ui/react-popover";
import { cn } from "@/lib/utils";
import { catalogueHref } from "@/lib/catalogue-url";
import { servicesHref } from "@/lib/services-url";
import { Icon } from "./icon";
import { LogoMark } from "@/components/brand/logo";
import { Avatar } from "@/components/ui/avatar";
import { Menu, MenuContent, MenuItem, MenuLabel, MenuSeparator, MenuTrigger } from "@/components/ui/dropdown";
import type { SessionUser } from "@/server/auth/session";

const DESKTOP_NAV_MEDIA = "(min-width: 1280px)";
const MOBILE_SHOWCASE_MEDIA = "(max-width: 1279px) and (min-height: 521px)";
const MOBILE_SHOWCASE_IDS = ["services", "learn", "resources", "explore"] as const;
function mobileShowcaseSrc(id: string, width: number) {
  return `/brand/mobile-menu/${id}-v2-${width}.webp`;
}
const SHOWCASE_SIZES = "(max-width: 410px) calc(100vw - 36px), 374px";
function showcaseSrcSet(id: string) {
  return [400, 800].map(width => `${mobileShowcaseSrc(id, width)} ${width}w`).join(", ");
}
const NAV_ICONS: Record<string, string> = {
  "/formations": "school", "/formations-en-ligne": "videocam", "/logiciels": "apps",
  "/projets": "workspaces", "/a-propos": "info", "/abonnements": "menu_book",
  "/scolia": "account_tree", "/aide": "help", "/actualites": "newspaper",
  "/forum": "forum", "/partenariat": "handshake", "/contact": "mail", "/services": "briefcase", "/contact?sujet=Demande%20de%20devis": "send",
};

function menuHref(path: string) {
  return path === "/services" ? servicesHref("menu") : catalogueHref(path, "menu");
}

type Props = { user: Pick<SessionUser, "displayName" | "email" | "isAdmin" | "photoProfil"> | null; logoutAction: () => Promise<void>; unread?: number; preview?: boolean };

function navigationGroups(t: ReturnType<typeof useTranslations<"nav">>, user: Props["user"]) {
  return [
    { id: "services", icon: "briefcase", label: t("services"), links: [
      { href: "/services", title: t("ourServices") },
      { href: "/contact?sujet=Demande%20de%20devis", title: t("quote") },
    ] },
    { id: "learn", icon: "school", label: t("learn"), links: [
      { href: "/formations", title: t("catalog") },
      { href: "/formations-en-ligne", title: t("live") },
      ...(user ? [{ href: "/abonnements", title: t("myTrainings") }] : []),
    ] },
    { id: "resources", icon: "apps", label: t("resources"), links: [
      { href: "/logiciels", title: t("software") },
      { href: "/scolia", title: t("scolia") },
      { href: "/aide", title: t("help") },
    ] },
    { id: "explore", icon: "workspaces", label: t("discover"), links: [
      { href: "/projets", title: t("projects") },
      { href: "/actualites", title: t("news") },
      { href: "/forum", title: t("forum") },
      { href: "/partenariat", title: t("partnership") },
      { href: "/a-propos", title: t("about") },
      { href: "/contact", title: t("contact") },
    ] },
  ] as const;
}

export function DesktopNav({ user }: { user: Props["user"] }) {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const locale = useLocale();
  const [exploring, setExploring] = useState(false);
  useEffect(() => {
    const desktop = window.matchMedia(DESKTOP_NAV_MEDIA);
    const closeOnMobile = (event: MediaQueryListEvent) => {
      if (!event.matches) setExploring(false);
    };
    desktop.addEventListener("change", closeOnMobile);
    return () => desktop.removeEventListener("change", closeOnMobile);
  }, []);
  const links = [
    { href: "/services", label: t("services") },
    { href: "/formations", label: t("formations") },
    { href: "/formations-en-ligne", label: t("live") },
    { href: "/logiciels", label: t("software") },
    { href: "/projets", label: t("projects") },
    { href: "/a-propos", label: t("aboutShort") },
  ];
  return (
    <nav className="jp-desktop-nav hidden items-center gap-1 lg:flex" aria-label={locale === "en" ? "Main menu" : "Menu principal"}>
      {links.map(link => {
        const active = pathname === link.href || pathname.startsWith(link.href + "/");
        return <Link
          href={menuHref(link.href)}
          key={link.href}
          aria-current={active ? "page" : undefined}
          className={cn(
            "jp-nav-link relative inline-flex min-h-10 items-center whitespace-nowrap px-3 text-[13px] font-medium text-copy transition-colors hover:text-ink",
            active && "jp-nav-link-active text-ink",
          )}
        >{link.label}</Link>;
      })}
      <Popover.Root open={exploring} onOpenChange={setExploring}>
        <Popover.Trigger asChild>
          <button type="button" className="jp-explore-trigger">
            <span>{t("exploreSection")}</span>
            <MaterialIcon name="keyboard_arrow_down" size={13} />
          </button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content className="jp-explore-panel" align="end" sideOffset={14} collisionPadding={16} aria-label={t("exploreSection")}>
            <div className="jp-explore-heading"><MaterialIcon name="apps" size={20} /> {t("exploreSection")}</div>
            <div className="jp-explore-grid">
              {navigationGroups(t, user).map(group => (
                <section key={group.id}>
                  <h2><MaterialIcon name={group.icon} size={17} />{group.label}</h2>
                  <ul>{group.links.map(link => (
                    <li key={link.href}><Link href={menuHref(link.href)} onClick={() => setExploring(false)}
                      aria-current={pathname === link.href ? "page" : undefined}>
                      {link.title}<MaterialIcon name="arrow_forward" size={14} />
                    </Link></li>
                  ))}</ul>
                </section>
              ))}
            </div>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </nav>
  );
}

export function AccountMenu({ user, logoutAction, unread = 0, preview = false }: Props) {
  const t = useTranslations("nav");
  const [logoutPending, startLogout] = useTransition();
  if (!user && preview) return <Link href="/contact" className="hidden min-h-9 items-center rounded-full bg-ink px-4 text-sm font-medium text-canvas sm:inline-flex">{t("contact")}</Link>;
  if (!user) {
    return (
      <div className="hidden items-center gap-2 sm:flex">
        <Link href="/connexion" className="inline-flex h-9 items-center whitespace-nowrap rounded-lg px-3 text-sm font-medium text-copy transition hover:bg-panel-2 hover:text-ink">
          {t("login")}
        </Link>
        <Link href="/inscription" className="inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-lg bg-ink px-3.5 text-sm font-medium text-canvas shadow-sm transition hover:bg-ink/85">
          {t("signup")}
        </Link>
      </div>
    );
  }
  return (
    <Menu modal={false}>
      <MenuTrigger asChild>
        <button type="button" className="relative inline-flex h-9 items-center gap-2 rounded-full border pl-0.5 pr-2.5 text-sm font-medium text-ink transition hover:bg-panel-2" aria-label={t("mySpace")}>
          <Avatar name={user.displayName} src={user.photoProfil} size={30} />
          <span className="hidden max-w-32 truncate md:inline">{user.displayName}</span>
          <MaterialIcon name="keyboard_arrow_down" size={20} className="size-3.5 text-muted" />
          {unread > 0 ? <span className="absolute -right-0.5 -top-0.5 inline-flex min-w-5 items-center justify-center rounded-full bg-accent-500 px-1 text-[10px] font-bold text-white">{unread}</span> : null}
        </button>
      </MenuTrigger>
      <MenuContent className="jp-account-dropdown">
        <div className="flex items-center gap-3 px-3 py-2">
          <Avatar name={user.displayName} src={user.photoProfil} size={38} />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-ink">{user.displayName}</p>
            <p className="truncate text-xs text-muted">{user.isAdmin ? t("administrator") : t("member")}</p>
          </div>
        </div>
        <MenuSeparator />
        <MenuLabel>{t("mySpace")}</MenuLabel>
        <MenuItem asChild>
          <Link href="/profil">
            <MaterialIcon name="account_circle" size={20} /> {t("profile")}
          </Link>
        </MenuItem>
        <MenuItem asChild>
          <Link href="/profil/modifier">
            <Icon name="settings" className="size-4" /> {t("settings")}
          </Link>
        </MenuItem>
        <MenuItem asChild>
          <Link href="/abonnements">
            <Icon name="book-open" className="size-4" /> {t("myTrainings")}
          </Link>
        </MenuItem>
        <MenuItem asChild>
          <Link href="/mes-projets">
            <Icon name="folder-kanban" className="size-4" /> {t("myProjects")}
          </Link>
        </MenuItem>
        <MenuItem asChild>
          <Link href="/notifications" className="justify-between">
            <span className="flex items-center gap-3">
              <Icon name="notifications" className="size-4" /> {t("notifications")}
            </span>
            {unread > 0 ? <span className="rounded-full bg-accent-500 px-1.5 text-[10px] font-bold text-white">{unread}</span> : null}
          </Link>
        </MenuItem>
        {user.isAdmin ? (
          <>
            <MenuSeparator />
            <MenuItem asChild>
              <Link href="/admin">
                <MaterialIcon name="shield" size={20} /> {t("admin")}
              </Link>
            </MenuItem>
          </>
        ) : null}
        <MenuSeparator />
        <MenuItem
          disabled={logoutPending}
          className="text-danger data-[highlighted]:text-danger"
          onSelect={() => {
            // Un submit natif depuis un menu Radix qui se démonte peut être perdu.
            // La transition garantit l'appel de l'action serveur de déconnexion.
            startLogout(() => { void logoutAction(); });
          }}
        >
          <MaterialIcon name="logout" size={20} /> {t("logout")}
        </MenuItem>
      </MenuContent>
    </Menu>
  );
}

export function MobileDrawer({ user, logoutAction, preview = false }: Props) {
  const t = useTranslations("nav");
  const tc = useTranslations("common");
  const pathname = usePathname();
  const router = useRouter();
  const locale = useLocale();
  const { theme, setTheme } = useTheme();
  const [pendingLanguage, startLanguageTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [panel, setPanel] = useState<string | null>(null);
  const [seenPath, setSeenPath] = useState(pathname);
  const back = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef<string | null>(null);
  useEffect(() => {
    const desktop = window.matchMedia(DESKTOP_NAV_MEDIA);
    const closeOnDesktop = (event: MediaQueryListEvent) => {
      if (!event.matches) return;
      setOpen(false);
      setPanel(null);
      returnFocus.current = null;
    };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);
  if (seenPath !== pathname) {
    setSeenPath(pathname);
    setOpen(false);
    setPanel(null);
  }
  const sections = navigationGroups(t, user);
  const section = sections.find(group => group.id === panel);
  const showcase = section ?? (panel === null ? sections.find(group => group.links.some(link => pathname === link.href || pathname.startsWith(link.href + "/"))) ?? sections[0] : undefined);
  const warmedImages = useRef(new Map<string, HTMLImageElement>());
  const warmVisual = useCallback((id: string, priority: "auto" | "low" | "high" = "low") => {
    if (!window.matchMedia(MOBILE_SHOWCASE_MEDIA).matches) return;
    const existing = warmedImages.current.get(id);
    if (existing) { if (priority === "high") existing.fetchPriority = priority; return; }
    const image = new window.Image();
    image.decoding = "async";
    image.fetchPriority = priority;
    image.sizes = SHOWCASE_SIZES;
    image.srcset = showcaseSrcSet(id);
    image.onerror = () => { warmedImages.current.delete(id); };
    warmedImages.current.set(id, image);
    image.src = mobileShowcaseSrc(id, 400);
    void image.decode().catch(() => {});
  }, []);
  const currentVisual = showcase?.id ?? "services";
  useEffect(() => {
    const media = window.matchMedia(MOBILE_SHOWCASE_MEDIA);
    let timer: number | undefined;
    let idle: number | undefined;
    const cancel = () => {
      if (timer !== undefined) window.clearTimeout(timer);
      if (idle !== undefined) window.cancelIdleCallback?.(idle);
    };
    const schedule = () => {
      cancel();
      if (!media.matches) return;
      const prepare = () => {
        if (!media.matches) return;
        warmVisual(currentVisual, "auto");
        timer = window.setTimeout(() => {
          if (media.matches) for (const id of MOBILE_SHOWCASE_IDS) if (id !== currentVisual) warmVisual(id);
        }, 1800);
      };
      if (typeof window.requestIdleCallback === "function") idle = window.requestIdleCallback(prepare, { timeout: 1200 });
      else timer = window.setTimeout(prepare, 200);
    };
    if (document.readyState === "complete") schedule();
    else window.addEventListener("load", schedule, { once: true });
    media.addEventListener("change", schedule);
    return () => { cancel(); window.removeEventListener("load", schedule); media.removeEventListener("change", schedule); };
  }, [currentVisual, warmVisual]);
  useEffect(() => {
    if (!open) return;
    if (panel) {
      back.current?.focus();
    } else if (returnFocus.current) {
      document.getElementById(returnFocus.current)?.focus();
      returnFocus.current = null;
    }
  }, [open, panel]);
  const changeOpen = (visible: boolean) => {
    if (visible) warmVisual(currentVisual, "high");
    setOpen(visible);
    if (!visible) {
      setPanel(null);
      returnFocus.current = null;
    }
  };
  const close = () => changeOpen(false);
  const changeLanguage = (next: string) => {
    if (next === locale) return;
    startLanguageTransition(async () => {
      await setLocale(next);
      router.refresh();
    });
  };

  return <DialogPrimitive.Root open={open} onOpenChange={changeOpen}>
    <DialogPrimitive.Trigger asChild>
      <button type="button" aria-label={tc("openMenu")} aria-controls="mobile-drawer" aria-expanded={open}
        onPointerDown={() => warmVisual(currentVisual, "high")} onFocus={() => warmVisual(currentVisual, "auto")}
        className="jp-mobile-trigger inline-flex size-11 shrink-0 items-center justify-center rounded-md text-ink transition-colors hover:bg-panel-2 xl:hidden">
        <MaterialIcon name="menu" size={20} className="size-[21px]" />
      </button>
    </DialogPrimitive.Trigger>
    {/* Portal indispensable : le backdrop-filter de l'en-tête est un contenant
        pour position:fixed, ce qui tronquait auparavant le tiroir mobile. */}
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="jp-scrim jp-mobile-scrim fixed inset-0 z-[110] xl:hidden" />
      <DialogPrimitive.Content id="mobile-drawer"
        className="jp-drawer jp-mobile-panel fixed z-[111] flex flex-col overflow-hidden bg-panel outline-none xl:hidden">
        <DialogPrimitive.Title className="sr-only">{tc("openMenu")}</DialogPrimitive.Title>
        <DialogPrimitive.Description className="sr-only">{t("menuHint")}</DialogPrimitive.Description>
        <div className="jp-mobile-panel-head flex shrink-0 items-center justify-between gap-3 px-5 py-4">
          <Link href="/" onClick={close} aria-label={`JP-Services — ${tc("home")}`} className="flex items-center gap-3">
            <LogoMark className="size-9" />
            <span>JP-Services</span>
          </Link>
          <DialogPrimitive.Close asChild>
            <button type="button" aria-label={tc("closeMenu")} className="inline-flex size-11 shrink-0 items-center justify-center rounded-md hover:bg-panel-2">
              <MaterialIcon name="close" size={20} className="size-5" />
            </button>
          </DialogPrimitive.Close>
        </div>
        <div className="jp-mobile-panel-scroll flex min-h-0 flex-1 flex-col">
          <div key={panel ?? "index"} className="jp-mobile-panel-body min-h-0 flex-1 overflow-y-auto overscroll-contain scrollbar-thin" data-testid="mobile-navigation">
            {panel ? (
              <div className="jp-mobile-panel-level">
                <button ref={back} type="button" className="jp-mobile-back" onClick={() => setPanel(null)}>
                  <MaterialIcon name="arrow_back" size={18} />{tc("back")}
                </button>
                {section ? <nav aria-label={section.label}>
                  <h2>{section.label}</h2>
                  {section.links.map(link => <Link key={link.href} className="jp-mobile-nav-row" href={menuHref(link.href)} onClick={close}
                    aria-current={pathname === link.href ? "page" : undefined}>
                    <MaterialIcon name={NAV_ICONS[link.href] ?? "arrow_forward"} size={19} />{link.title}
                    <MaterialIcon name="arrow_forward" size={17} />
                  </Link>)}
                </nav> : null}
                {panel === "language" ? <div className="jp-drawer-pref-options" id="drawer-languages" role="group" aria-label={t("language")}>
                  <h2>{t("language")}</h2>
                  {locales.map(value => <button key={value} type="button" data-testid={`drawer-language-${value}`}
                    aria-pressed={locale === value} disabled={pendingLanguage} onClick={() => changeLanguage(value)}>
                    {localeLabels[value].label}
                  </button>)}
                </div> : null}
                {panel === "theme" ? <div className="jp-drawer-pref-options" id="drawer-themes" role="group" aria-label={t("theme")}>
                  <h2>{t("theme")}</h2>
                  {(["light", "dark", "system"] as const).map(value => <button key={value} type="button"
                    data-testid={`drawer-theme-${value}`} aria-pressed={theme === value} onClick={() => setTheme(value)}>
                    {value === "light" ? t("themeLight") : value === "dark" ? t("themeDark") : t("themeSystem")}
                  </button>)}
                </div> : null}
              </div>
            ) : <>
              <div className="jp-mobile-shortcuts">
                <Link href={catalogueHref("/formations","menu")} onClick={close}><MaterialIcon name="school" size={19} />{t("formations")}</Link>
                <Link href={catalogueHref("/logiciels","menu")} onClick={close}><MaterialIcon name="apps" size={19} />{t("software")}</Link>
              </div>
              <nav aria-label={t("exploreSection")} className="jp-mobile-groups">
                {sections.map(group => <button key={group.id} type="button" id={`jp-mobile-group-${group.id}`} className="jp-mobile-nav-row"
                  onPointerDown={() => warmVisual(group.id, "high")} onFocus={() => warmVisual(group.id)}
                  onClick={event => { warmVisual(group.id, "high"); returnFocus.current = event.currentTarget.id; setPanel(group.id); }}>
                  <MaterialIcon name={group.icon} size={21} />{group.label}
                  <MaterialIcon name="chevron_right" size={18} />
                </button>)}
              </nav>
            {user ? <section className="mt-6">
              <p className="mb-2 border-b pb-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">{t("mySpace")}</p>
              <Link href="/profil" onClick={close} className="flex min-h-11 items-center px-2 text-sm font-medium">{user.displayName}</Link>
              <Link href="/notifications" onClick={close} className="flex min-h-11 items-center px-2 text-sm">{t("notifications")}</Link>
              {user.isAdmin ? <Link href="/admin" onClick={close} className="flex min-h-11 items-center px-2 text-sm">{t("admin")}</Link> : null}
              <form action={logoutAction}><button type="submit" className="flex min-h-11 items-center gap-2 px-2 text-sm text-danger"><MaterialIcon name="logout" size={20} className="size-4" />{t("logout")}</button></form>
            </section> : null}
            </>}
            {showcase ? <figure key={showcase.id} className="jp-mobile-showcase" data-testid="mobile-showcase" data-section={showcase.id}>
              <div className="jp-mobile-showcase-image">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={mobileShowcaseSrc(showcase.id, 400)} srcSet={showcaseSrcSet(showcase.id)}
                  sizes={SHOWCASE_SIZES} width={400} height={225} alt="" loading="eager" fetchPriority="high" decoding="async" />
              </div>
              <figcaption><MaterialIcon name={showcase.icon} size={18} />{showcase.label}</figcaption>
            </figure> : null}
          </div>
          <div className="jp-mobile-panel-foot shrink-0 px-5 py-4">
            {!user ? <div className="mb-3 grid grid-cols-2 gap-2">
              <Link href={preview ? servicesHref("menu") : "/connexion"} onClick={close} className="inline-flex min-h-11 items-center justify-center rounded-md border px-3 text-xs font-semibold">{preview ? t("services") : t("login")}</Link>
              <Link href={preview ? "/contact" : "/inscription"} onClick={close} className="inline-flex min-h-11 items-center justify-center rounded-md bg-ink px-3 text-xs font-semibold text-canvas">{preview ? t("contact") : t("signup")}</Link>
            </div> : null}
            <div className="jp-drawer-preferences" aria-label={t("language") + " / " + t("theme")}>
              <div className="flex items-center justify-between gap-3">
                <button type="button" id="jp-mobile-language" data-testid="drawer-language-trigger" aria-label={t("language")} aria-expanded={panel === "language"}
                  className="jp-drawer-pref-trigger"
                  onClick={event => { returnFocus.current = event.currentTarget.id; setPanel(panel === "language" ? null : "language"); }}>
                  <MaterialIcon name="language" size={19}/><span>{localeLabels[locale as keyof typeof localeLabels]?.short ?? "FR"}</span>
                  <MaterialIcon name="keyboard_arrow_down" size={16}/>
                </button>
                <button type="button" id="jp-mobile-theme" data-testid="drawer-theme-trigger" aria-expanded={panel === "theme"}
                  className="jp-drawer-pref-trigger"
                  onClick={event => { returnFocus.current = event.currentTarget.id; setPanel(panel === "theme" ? null : "theme"); }}>
                  <MaterialIcon name="contrast" size={19}/><span>{t("theme")}</span>
                  <MaterialIcon name="keyboard_arrow_down" size={16}/>
                </button>
              </div>
            </div>
          </div>
        </div>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  </DialogPrimitive.Root>;
}
