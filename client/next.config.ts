import type { NextConfig } from "next";
import { resolveApiOrigin } from "./src/lib/api-origin";

const apiOrigin = resolveApiOrigin();

const nextConfig: NextConfig = {
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${apiOrigin}/api/:path*`
      }
    ];
  }
};

export default nextConfig;
