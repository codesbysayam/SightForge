# Dependency Audit Findings

The current `npm audit --audit-level=high` check reports eight advisories in the existing dependency tree.

## Findings

- `@isaacs/nonrecursive-glob-match` / `minimatch`: vulnerable versions in the ESLint TypeScript parser dependency tree.
- `js-yaml`: vulnerable version used by tooling.
- `nanoid`: vulnerable version in the root dependency tree.
- `postcss`: the audit currently resolves both a direct PostCSS dependency and a separate PostCSS 8.4.31 nested under Next.js 15.5.29.
- `sharp`: the installed 0.34.5 release inherits advisories in native image-processing libraries.
- `source-map-js`: the locked 1.2.1 release is within the affected range.

## Why this is not force-upgraded here

The audit output says the automatic remediation for the Next.js-nested PostCSS finding requires `npm audit fix --force`, which would install Next.js 16.5.3. This repository currently pins Next.js 15.5.29 and eslint-config-next 15.5.29. A Next major upgrade must be handled as a dedicated compatibility change with build, typecheck, lint, unit-test, and deployment verification.

The existing lockfile also contains a newer top-level PostCSS than the nested Next.js copy. Updating only the direct PostCSS dependency would therefore not remove the vulnerable nested copy.

## Required follow-up

1. Upgrade the pinned Next.js and matching eslint-config-next pair in a separate, explicitly reviewed major-version migration, or find a vendor-supported patched Next.js 15 release that bundles a safe PostCSS version.
2. Refresh the lockfile with non-breaking fixes for the tooling dependencies and inspect the resulting dependency graph.
3. Re-run `npm audit --audit-level=high`, `npm ci`, typecheck, lint, unit tests, and production build.
4. Review the sharp native binary release and ensure Vercel's install/build environment uses the patched platform package.

No dependency versions are changed by this documentation-only commit.
