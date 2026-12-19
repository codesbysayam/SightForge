import path from "path";
import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

export default function nextConfig(phase: string): NextConfig {
  const enableStandalone = process.env.NEXT_OUTPUT_STANDALONE === "1";

  return {
    distDir:
      phase === PHASE_DEVELOPMENT_SERVER
        ? "node_modules/.cache/next-dev"
        : ".next",
    output: enableStandalone ? "standalone" : undefined,
    poweredByHeader: false,
    productionBrowserSourceMaps: false,
    allowedDevOrigins: ["*.run.app", "localhost", "127.0.0.1"],
    images: {
      unoptimized: true,
    },
    eslint: {
      // ESLint runs via `npm run lint` and CI; skipping duplicate lint pass inside
      // `next build` keeps deployment builds well inside Cloud Run timeouts.
      ignoreDuringBuilds: true,
    },
    typescript: {
      // Type-checking runs via `tsc --noEmit` and CI; skipping duplicate tsc pass
      // inside `next build` saves ~9s and ~300 MB RAM during deployment builds.
      ignoreBuildErrors: true,
    },
    turbopack: {
      resolveAlias: {
        "@tensorflow/tfjs-core":
          "./node_modules/@tensorflow/tfjs-core/dist/tf-core.fesm.min.js",
        "@tensorflow/tfjs-converter":
          "./node_modules/@tensorflow/tfjs-converter/dist/tf-converter.fesm.min.js",
        "@tensorflow/tfjs-backend-webgl":
          "./node_modules/@tensorflow/tfjs-backend-webgl/dist/tf-backend-webgl.fesm.min.js",
        "@tensorflow/tfjs-backend-cpu":
          "./node_modules/@tensorflow/tfjs-backend-cpu/dist/tf-backend-cpu.fesm.min.js",
      },
    },
    experimental: {
      optimizePackageImports: ["lucide-react", "recharts", "motion"],
      webpackMemoryOptimizations: true,
      webpackBuildWorker: true,
      parallelServerBuildTraces: true,
    },
    outputFileTracingExcludes: {
      "*": [
        "node_modules/.cache/**",
        "node_modules/@img/**",
        "node_modules/sharp/**",
        "node_modules/@next/swc-linux-x64-gnu/**",
        "node_modules/@tensorflow/**",
        "node_modules/@tensorflow-models/**",
        "node_modules/recharts/**",
        "node_modules/motion/**",
        "node_modules/lucide-react/**",
        "node_modules/typescript/**",
        "node_modules/eslint/**",
        "node_modules/prettier/**",
        "node_modules/lightningcss*/**",
        "node_modules/@tailwindcss/**",
        "node_modules/axe-core/**",
        "public/assets/aistudio/**",
        "backend/**",
        "vision_engine/**",
        "tests/**",
        "docs/**",
        "scripts/**",
        "src/**",
      ],
    },
    async headers() {
      return [
        {
          source: "/(.*)",
          headers: [
            {
              key: "X-Content-Type-Options",
              value: "nosniff",
            },
            {
              key: "Referrer-Policy",
              value: "strict-origin-when-cross-origin",
            },
            {
              key: "Permissions-Policy",
              value: "camera=(self), microphone=(), geolocation=()",
            },
            {
              key: "X-DNS-Prefetch-Control",
              value: "off",
            },
          ],
        },
      ];
    },
    webpack: (config, { isServer }) => {
      config.resolve = config.resolve || {};
      if (isServer) {
        const prevExternals = config.externals;
        config.externals = [
          ...(Array.isArray(prevExternals)
            ? prevExternals
            : prevExternals
              ? [prevExternals]
              : []),
          "@tensorflow/tfjs-core",
          "@tensorflow/tfjs-converter",
          "@tensorflow/tfjs-backend-webgl",
          "@tensorflow/tfjs-backend-cpu",
          "@tensorflow-models/coco-ssd",
        ];
      }
      // Resolve modular TensorFlow.js packages to their official pre-bundled
      // Flat ESM (.fesm.min.js) distributions so webpack bundles 4 compact files
      // (~1 MB total) instead of 1,200+ individual kernel files.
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
