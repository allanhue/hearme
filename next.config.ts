import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async rewrites() {
    return [
      { source: "/dashboard/sentiment", destination: "/ui/sentiment" },
      { source: "/dashboard", destination: "/ui/dashboard" },
      { source: "/home", destination: "/ui/home" },
      { source: "/checkin", destination: "/ui/checkin" },
      { source: "/journal", destination: "/ui/journal" },
      { source: "/resources", destination: "/ui/resources" },
      { source: "/crisis", destination: "/ui/crisis" },
      { source: "/settings", destination: "/ui/settings" },
    ];
  },
};

export default nextConfig;