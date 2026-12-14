import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The monorepo packages are compiled into dist/: nothing to transpile here.
  reactStrictMode: true,
  // Next.js does not generate an AGENTS.md file on startup (re-enable it if you want).
  agentRules: false,
};

export default nextConfig;
