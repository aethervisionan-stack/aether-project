import type { NextConfig } from "next";
import { TESTLINEQI_HOST_PATTERN } from "./lib/testlineqi-host";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  compress: true,
  // Hide floating Next.js Dev Tools badge in local development.
  devIndicators: false,
  // Do not auto-write AGENTS.md on `next dev`.
  agentRules: false,
  // Multi-product Next host (lib/products.ts + route groups):
  // Quiz Medieval `/` → app/(medieval), TestLineQi `/teste-qi` →
  // app/(teste-qi)/teste-qi, Aether Vision `/aether` → app/(aether)/aether.
  // linetestqi.company and www: `/` rewrites to `/teste-qi` (beforeFiles +
  // proxy.ts). Not a redirect. `/teste-qi`, `/api`, `/_next`, favicon, and
  // the other products stay on their own paths.
  // Dedicated local port 3010 (package.json `dev`/`start`).
  // Never kill other projects' listeners on 3000/5173/8000/etc.
  allowedDevOrigins: [
    "127.0.0.1",
    "localhost",
    "linetestqi.company",
    "www.linetestqi.company",
  ],
  serverExternalPackages: ["@neondatabase/serverless"],
  transpilePackages: [
    "@solana/wallet-adapter-react",
    "@solana/wallet-adapter-react-ui",
    "@solana/wallet-adapter-base",
    "@solana/wallet-adapter-phantom",
    "@solana/wallet-adapter-backpack",
  ],
  async rewrites() {
    return {
      // beforeFiles: `/` is a real Medieval page. afterFiles would never run.
      // Source is exactly `/` so `/teste-qi` is not rewritten again (no loop).
      beforeFiles: [
        {
          source: "/",
          has: [
            {
              type: "host",
              value: TESTLINEQI_HOST_PATTERN,
            },
          ],
          destination: "/teste-qi",
        },
      ],
    };
  },
};

export default nextConfig;
