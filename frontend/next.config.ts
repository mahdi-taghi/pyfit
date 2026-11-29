import type { NextConfig } from "next";
import { config as loadEnv } from "dotenv";
import path from "path";
import withPWAInit from "@ducanh2912/next-pwa";

// Load shared environment variables from the repo root
loadEnv({
  path: path.resolve(__dirname, "../.env"),
  override: false,
});

const withPWA = withPWAInit({
  dest: "public",
  disable: process.env.NODE_ENV === "development",
  register: true,
  fallbacks: {
    document: "/offline",
  },
  workboxOptions: {
    skipWaiting: true,
    clientsClaim: true,
  },
});

const nextConfig: NextConfig = {
  reactStrictMode: true,
  output: "standalone",
  // PWA plugin injects webpack config; acknowledge Turbopack for `next dev`
  turbopack: {},
};

export default withPWA(nextConfig);
