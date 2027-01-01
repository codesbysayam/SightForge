# Vercel project root mapping

This repository's Next.js web application lives at the repository root. The
frontend deployment project must use the repository root as its Root Directory
in Vercel; there is no `frontend/` application directory.

## Vercel project setup

- Project: `sight-forge-frontend`
- Root Directory: `.` (repository root)
- Install Command: `npm ci`
- Build Command: `npm run build`
- Output: managed by Next.js (do not set a static output directory)

Vercel project settings are managed in the Vercel dashboard/API and cannot be
changed by this repository file. This document records the required mapping so
the deployment configuration is reproducible and reviewable.
