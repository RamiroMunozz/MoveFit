import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Impide que `next dev` y `next build` escriban instrucciones para agentes.
  agentRules: false,
  experimental: {
    agentUpgrade: false,
  },
};

export default nextConfig;
