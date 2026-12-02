import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["192.168.8.104"],
  images: {
    remotePatterns: [{ protocol: "https", hostname: "res.cloudinary.com", pathname: "/**" }],
  },
  /* The repo root contains a stray npm lockfile from project scaffolding.
   * Pin the real workspace root so Next.js stops inferring it from lockfiles. */
  turbopack: {
    root: __dirname,
  },
};

export default nextConfig;
