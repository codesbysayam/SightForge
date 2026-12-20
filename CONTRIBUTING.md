# Contributing to SightForge

SightForge has two deliberately separate execution paths: browser-local detection and the optional self-hosted Python/YOLO backend. Keep that boundary explicit in every change.

## Development setup

```bash
npm install
npm run dev
```

The application runs at `http://localhost:3000`. Camera access requires a secure context (HTTPS or localhost) and explicit browser permission.

## Validation

Run the checks relevant to your change before opening a pull request:

```bash
npx tsc --noEmit
npm run lint
npm test
npm run format:check
npm run build
```

If a check cannot run in your environment, state that clearly rather than reporting it as passed.

## Computer-vision invariants

- Keep frame payloads aligned with the canonical schema documented in the README.
- Reject stale, out-of-order, and cross-stream frames.
- An empty accepted frame must clear old detections; never preserve ghost boxes.
- Do not infer pose keypoints from a detector that does not produce them.
- Keep browser-local inference independent of optional backend availability.
- Add or update regression tests for detection, tracking, frame lifecycle, and threshold changes.

## Pull request checklist

- [ ] Explain the user-visible or operational problem.
- [ ] Describe the implementation and affected runtime mode.
- [ ] Include reproduction steps for bug fixes.
- [ ] Add regression coverage where practical.
- [ ] Record the exact validation commands and their outcomes.
- [ ] Document new environment variables and safe defaults.
- [ ] Confirm no credentials, private footage, or personal data are committed.

## Configuration and security

Use local environment files for secrets and never commit API keys, tokens, camera recordings, or production data. Prefer documented placeholders in examples. Treat camera frames and derived biometric-like signals as sensitive data.

Keep changes focused and preserve the browser-local zero-key path unless a proposal explicitly changes that product requirement.
