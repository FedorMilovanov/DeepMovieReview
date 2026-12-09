import type { NextConfig } from "next";

// Explicit local-only embedding mode for Arena's live preview. Production keeps
// its anti-framing policy, even if the preview flag is accidentally present.
const embeddedDevelopment = process.env.NODE_ENV === "development" && process.env.DMR_EMBEDDED_PREVIEW === "true";

const contentSecurityPolicy = [
  "default-src 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  embeddedDevelopment
    ? "frame-ancestors 'self' https://arena.ai https://*.arena.ai https://*.e2b.app"
    : "frame-ancestors 'none'",
  "object-src 'none'",
  embeddedDevelopment ? "script-src 'self' 'unsafe-inline' 'unsafe-eval'" : "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  embeddedDevelopment ? "connect-src 'self' ws: wss:" : "connect-src 'self'",
  "media-src 'self' blob:",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
].join("; ");

const securityHeaders = [
  {
    key: "Content-Security-Policy",
    value: contentSecurityPolicy,
  },
  {
    key: "X-Content-Type-Options",
    value: "nosniff",
  },
  ...(!embeddedDevelopment ? [{ key: "X-Frame-Options", value: "DENY" }] : []),
  {
    key: "Referrer-Policy",
    value: "strict-origin-when-cross-origin",
  },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=()",
  },
];

const nextConfig: NextConfig = {
  ...(embeddedDevelopment ? { allowedDevOrigins: ["*.e2b.app", "127.0.0.1", "localhost"], devIndicators: false as const } : {}),
  poweredByHeader: false,
  reactStrictMode: true,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
      {
        // Cover art is replaced in place (same path, new bytes). Force browsers
        // to revalidate every load so a swapped loop/poster can never be served
        // stale from a media cache; the URLs also carry a content version query.
        source: "/covers/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=0, must-revalidate" }],
      },
    ];
  },
};

export default nextConfig;
