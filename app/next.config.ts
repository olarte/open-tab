import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  async redirects() {
    return [
      { source: '/try', destination: '/', permanent: false },
      { source: '/demo', destination: '/', permanent: false },
      { source: '/hedera', destination: '/', permanent: false },
      { source: '/merchant', destination: '/', permanent: false },
      { source: '/family', destination: '/', permanent: false },
      { source: '/family/:path*', destination: '/', permanent: false },
    ]
  },
  serverExternalPackages: ['@hashgraph/sdk'],
  allowedDevOrigins: ['127.0.0.1'],
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
