import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@react-pdf/renderer", "pg", "@electric-sql/pglite", "bcryptjs", "sharp"],
  outputFileTracingIncludes: {
    "/**": ["./drizzle/**/*", "./assets/**/*", "./public/brand/**/*", "./public/demo/**/*"],
  },
  images: { remotePatterns: [{ protocol: "https", hostname: "**" }] },
  poweredByHeader: false,
};

export default nextConfig;
