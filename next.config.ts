import type { NextConfig } from "next";
import { withEve } from "eve/next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  serverExternalPackages: ["postgres"],
  turbopack: {
    root: import.meta.dirname,
  },
};

export default withEve(nextConfig);