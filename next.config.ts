import type { NextConfig } from "next";

const isGitHubPagesBuild = process.env.npm_lifecycle_event === "build:github";

const nextConfig: NextConfig = {
  output: isGitHubPagesBuild ? "export" : undefined,
  typescript: {
    tsconfigPath: isGitHubPagesBuild
      ? "tsconfig.github.json"
      : "tsconfig.json",
  },
};

export default nextConfig;
