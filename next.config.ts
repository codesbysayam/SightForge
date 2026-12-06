import path from "path";
import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

export default function nextConfig(phase: string): NextConfig {
  return {
    distDir:
      phase === PHASE_DEVELOPMENT_SERVER
        ? "node_modules/.cache/next-dev"
        : ".next",
    output: "standalone",
    allowedDevOrigins: ["*.run.app", "localhost", "127.0.0.1"],
    images: {
      remotePatterns: [
        {
          protocol: "https",
          hostname: "images.unsplash.com",
          port: "",
          pathname: "/**",
        },
        {
          protocol: "https",
          hostname: "picsum.photos",
          port: "",
          pathname: "/**",
        },
      ],
    },
    webpack: (config) => {
      config.resolve = config.resolve || {};
      // Resolve modular TensorFlow.js packages to their official pre-bundled
      // Flat ESM (.fesm.min.js) distributions so webpack bundles 4 compact files
      // (~1 MB total) instead of 1,200+ individual kernel files that caused
      // >32 MiB dev chunks and slow/OOM production builds.
      config.resolve.alias = {
        ...(config.resolve.alias || {}),
        "@tensorflow/tfjs-core$": path.resolve(
          process.cwd(),
          "node_modules/@tensorflow/tfjs-core/dist/tf-core.fesm.min.js"
        ),
        "@tensorflow/tfjs-converter$": path.resolve(
          process.cwd(),
          "node_modules/@tensorflow/tfjs-converter/dist/tf-converter.fesm.min.js"
        ),
        "@tensorflow/tfjs-backend-webgl$": path.resolve(
          process.cwd(),
          "node_modules/@tensorflow/tfjs-backend-webgl/dist/tf-backend-webgl.fesm.min.js"
        ),
        "@tensorflow/tfjs-backend-cpu$": path.resolve(
          process.cwd(),
          "node_modules/@tensorflow/tfjs-backend-cpu/dist/tf-backend-cpu.fesm.min.js"
        ),
      };
      return config;
    },
  };
}
