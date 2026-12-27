import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Tailwind só no painel; o site público usa CSS Modules.
  turbopack: { rules: { "painel.css": { loaders: ["@tailwindcss/turbopack"] } } },
};

export default nextConfig;
