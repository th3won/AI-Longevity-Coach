---
name: verify
description: Verify a change to this app end to end before reporting it done. Use after any change to source, build config or dependencies.
---

1. Run `npm ci` if `node_modules` is missing, then `npm run verify` (typecheck, then Playwright against two production builds: with a dummy key and with no key).
2. If the change adds or alters behaviour, add a test in `e2e/`. For a bug fix, confirm that the test fails on the old code.
3. For a visual change, take a screenshot in Chromium and look at it. Styling comes from the Tailwind CDN; where that host is blocked the page is unstyled, so say that the look was not checked.
4. For a bundle change, compare the gzip sizes `npm run build` prints before and after.
5. Report what ran, the results, and what was not covered.

Notes
- The suite blocks all outside network and points the app's server at a stand-in for Gemini. It never proves that the real API, model name or prompt works; that needs a real key and a manual run.
- Ports 4173, 4174 and 4175 must be free. Stop only servers you started.
- Do not skip or loosen a test to get a pass.
- If Playwright cannot find its browser, run `npx playwright install chromium`, except in Claude Code cloud sessions, where a matching one is preinstalled.
