import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: [
    "koswati.web.id",
    "*.koswati.web.id",
    "subincandescent-arnoldo-enormously.ngrok-free.dev",
    "*.ngrok-free.dev",
    "*.ngrok-free.app",
    "*.ngrok.io",
    "localhost:3000",
    "localhost:3001",
    "127.0.0.1:3000"
  ],
  experimental: {
    turbopackFileSystemCacheForDev: false,
    serverActions: {
      bodySizeLimit: "10mb",
      allowedOrigins: [
        "koswati.web.id",
        "*.koswati.web.id",
        "subincandescent-arnoldo-enormously.ngrok-free.dev",
        "*.ngrok-free.dev",
        "*.ngrok-free.app",
        "*.ngrok.io",
        "localhost:3000",
        "localhost:3001",
        "127.0.0.1:3000"
      ],
    },
  },
};

export default nextConfig;
