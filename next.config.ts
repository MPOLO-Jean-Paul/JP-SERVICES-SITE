import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
  {
    key: "Permissions-Policy",
    value: 'camera=(self "https://meet.jit.si"), microphone=(self "https://meet.jit.si"), geolocation=(), payment=()',
  },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
];

const reportOnlyCsp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/ https://meet.jit.si",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://accounts.google.com/gsi/",
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data: blob: https:",
  "media-src 'self' blob: https:",
  "connect-src 'self' https://accounts.google.com/gsi/ https://meet.jit.si",
  "frame-src https://accounts.google.com/gsi/ https://meet.jit.si",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
].join("; ");

const nextConfig: NextConfig = {
  reactStrictMode: true,
  experimental: { serverActions: { bodySizeLimit: "8mb" } },
  agentRules: false,
  poweredByHeader: false,
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
  images: {
    // Sur Cloudflare Workers, les images sont servies telles quelles (pas de sharp).
    unoptimized: process.env.CLOUDFLARE_BUILD === "1",
    formats: ["image/avif", "image/webp"],
    qualities: [75, 90],
    remotePatterns: [
      { protocol: "https", hostname: "**.r2.dev" },
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
    ],
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: process.env.JP_PREVIEW_MODE === "1" && process.env.JP_CSP_REPORT_ONLY === "1"
          ? [...securityHeaders, { key: "Content-Security-Policy-Report-Only", value: reportOnlyCsp }]
          : securityHeaders,
      },
      ...["services", "learn", "resources", "explore"].flatMap(id => [400, 800].map(width => ({
        source: "/brand/mobile-menu/" + id + "-v2-" + width + ".webp",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      }))),
      {
        source: "/admin/:path*",
        headers: [
          { key: "Cache-Control", value: "private, no-store" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
      ...["/abonnements/programme/:path*", "/formations/:id/programme"].map(source => ({
        source,
        headers: [
          { key: "Cache-Control", value: "private, no-store, max-age=0" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      })),
      {
        source: "/sw.js",
        headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate, max-age=0" }],
      },
    ];
  },
  async redirects() {
    // Anciennes URL PHP → nouvelles routes (redirections permanentes pour le SEO).
    const legacy: Record<string, string> = {
      "/index.php": "/",
      "/formations.php": "/formations",
      "/formation_detail.php": "/formations",
      "/actualites.php": "/actualites",
      "/article.php": "/actualites",
      "/projets.php": "/projets",
      "/forum.php": "/forum",
      "/apropos.php": "/a-propos",
      "/contact.php": "/contact",
      "/aide.php": "/aide",
      "/connexion.php": "/connexion",
      "/inscription.php": "/inscription",
      "/logiciels.php": "/logiciels",
      "/partenariat.php": "/partenariat",
      "/formations-en-ligne.php": "/formations-en-ligne",
      "/conditions.php": "/conditions",
      "/confidentialite.php": "/confidentialite",
      "/cookies.php": "/cookies",
      "/profil.php": "/profil",
      "/mes_abonnements.php": "/abonnements",
      "/mes_notifications.php": "/notifications",
      "/produits.php": "/produits",
      "/solution_digitale.php": "/solution-digitale",
      "/ad/solution-digitale-tout-en-un.html": "/solution-digitale",
      "/ad/solution-digitale": "/solution-digitale",
    };
    return [
      // Domaine canonique : www.jp-services.org → jp-services.org (même chemin, redirection permanente).
      { source: "/:path*", has: [{ type: "host" as const, value: "www.jp-services.org" }], destination: "https://jp-services.org/:path*", permanent: true },
      { source: "/sitemap", destination: "/sitemap.xml", permanent: true },
      ...Object.entries(legacy).map(([source, destination]) => ({ source, destination, permanent: true })),
    ];
  },
};

export default withNextIntl(nextConfig);
