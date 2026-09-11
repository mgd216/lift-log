import type { NextConfig } from "next";
import withPWAInit from "@ducanh2912/next-pwa";

const withPWA = withPWAInit({
  dest: "public",
  disable: process.env.NODE_ENV === "development",
  register: true,
  cacheOnFrontEndNav: true,
  reloadOnOnline: false,
  dynamicStartUrlRedirect: "/workout",
  fallbacks: {
    document: "/~offline",
  },
});

const nextConfig: NextConfig = {};

export default withPWA(nextConfig);
