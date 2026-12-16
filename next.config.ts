import createMDX from "@next/mdx";
import type { NextConfig } from "next";

// Production builds in CI/Docker use standalone output
const isDeployBuild = !!(process.env.CI || process.env.DOCKER_BUILD);

const nextConfig: NextConfig = {
  ...(isDeployBuild && { output: "standalone" }),
  pageExtensions: ["js", "jsx", "md", "mdx", "ts", "tsx"],
  poweredByHeader: false,
  cacheMaxMemorySize: 16 * 1024 * 1024,
  experimental: {
    optimizePackageImports: ["@react-three/drei", "@uiw/react-md-editor", "highlight.js"],
  },
  images: {
    minimumCacheTTL: 86_400,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "stasis-staging.hackclub-assets.com",
      },
      {
        protocol: "https",
        hostname: "stasis.hackclub-assets.com",
      },
      {
        protocol: "https",
        hostname: "*.slack-edge.com",
      },
      {
        protocol: "https",
        hostname: "blueprint.hackclub.com",
      },
      {
        protocol: "https",
        hostname: "cdn.hackclub.com",
      },
      {
        protocol: "https",
        hostname: "user-cdn.hackclub-assets.com",
      },
      {
        protocol: "https",
        hostname: "files.catbox.moe",
      },
      {
        protocol: "https",
        hostname: "placehold.co",
      },
    ],
  },
};

const withMDX = createMDX({
  options: {
    remarkPlugins: [["remark-gfm", {}]],
  },
});

export default withMDX(nextConfig);
