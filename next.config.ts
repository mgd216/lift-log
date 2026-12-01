import type { NextConfig } from "next";
import withPWAInit from "@ducanh2912/next-pwa";

const isDev = process.env.NODE_ENV === "development";

const withPWA = withPWAInit({
  dest: "public",
  disable: isDev,
  register: true,
  cacheOnFrontEndNav: true,
  reloadOnOnline: false,
  dynamicStartUrlRedirect: "/workout",
  fallbacks: {
    document: "/~offline",
  },
});

const nextConfig: NextConfig = {};

export default isDev ? nextConfig : withPWA(nextConfig);
