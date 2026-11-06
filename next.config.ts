import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: process.env.DEPLOY_TARGET === "vps" ? "standalone" : undefined,
  // Private runtime data must never be copied into a deployment artifact.
  outputFileTracingExcludes: {
    "/*": ["./data/**/*", "./.env*", "./**/*.sqlite", "./**/*.sqlite-*", "./**/*.sqlite3", "./**/*.sqlite3-*", "./**/*.db", "./**/*.db-*"],
  },
  images: {
    localPatterns: [{ pathname: "/berubah/**", search: "" }, { pathname: "/_next/static/media/**", search: "" }],
    minimumCacheTTL: 60,
  },
  async redirects() {
    return [{ source: "/demo-gaby-afdhal", destination: "/gaby-afdhal", permanent: true }];
  },
  async headers() {
    return [
      {
        // Guest token lives in the query string; keep it out of Referer sent to Maps/R2/etc.
        source: "/:path*",
        headers: [{ key: "Referrer-Policy", value: "no-referrer" }],
      },
    ];
  },
};

export default nextConfig;
