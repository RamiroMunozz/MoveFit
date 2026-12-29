import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Stop `next dev` and `next build` from writing agent instruction files.
  agentRules: false,
  experimental: {
    agentUpgrade: false,
  },
};

export default nextConfig;
