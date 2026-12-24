import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The old pages are now parts of the workshop.
  redirects: async () =>
    ["/run", "/instances", "/configure", "/results"].map((source) => ({
      source,
      destination: "/",
      permanent: false,
    })),
};

export default nextConfig;
