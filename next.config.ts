import type { NextConfig } from "next";

// The dev server runs inside a sandbox preview that embeds the app in an
// iframe served from *.e2b.app and sends requests from that origin. Production
// keeps the hard doors shut (frame-ancestors 'none', X-Frame-Options: DENY);
// only development opens them, so a preview is not silently blank.
const isDev = process.env.NODE_ENV !== "production";
const frameAncestors = isDev
  ? "frame-ancestors 'self' https://*.e2b.app"
  : "frame-ancestors 'none'";

const contentSecurityPolicy = [
  "default-src 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  frameAncestors,
  "object-src 'none'",
  /* React's dev build reconstructs callstacks with eval(); production never
     does, so unsafe-eval is a development-only allowance. */
  isDev ? "script-src 'self' 'unsafe-inline' 'unsafe-eval'" : "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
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
  ...(isDev
    ? []
    : [
        {
          key: "X-Frame-Options",
          value: "DENY",
        },
      ]),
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
  poweredByHeader: false,
  reactStrictMode: true,
  ...(isDev ? { allowedDevOrigins: ["127.0.0.1", "*.e2b.app"] } : {}),
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
