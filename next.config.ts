import type { NextConfig } from "next";

const isGitHubPagesBuild = process.env.npm_lifecycle_event === "build:github";

const nextConfig: NextConfig = {
  assetPrefix: isGitHubPagesBuild ? "/visual" : undefined,
  basePath: isGitHubPagesBuild ? "/visual" : undefined,
  output: isGitHubPagesBuild ? "export" : undefined,
  typescript: {
    tsconfigPath: isGitHubPagesBuild
      ? "tsconfig.github.json"
      : "tsconfig.json",
  },
};

export default nextConfig;
