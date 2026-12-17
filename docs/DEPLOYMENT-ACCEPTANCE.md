# Folia MVP — deployment and acceptance runbook

**Created:** 2026-12-17. **Status:** deployment configuration proposed; no published URL or physical-device test verified by this document.

## Platform decision
Use GitHub Pages first (public repository; no separate hosting account). The Vite reader uses `base: './'` and its static output is `dist/`. Source is the **current default branch** `feat/content-export-and-style`, not a conventional `main`. The workflow at `.github/workflows/pages.yml` deliberately targets that exact branch; if the default branch changes, edit workflow triggers and conditions in the same PR.

## Enable Pages (one owner action, if not already enabled)
1. Open https://github.com/gamesushi/folia/settings/pages while signed in with admin permission.
2. In **Build and deployment** set **Source** to **GitHub Actions** (not 'Deploy from a branch').
3. Merge the deployment workflow PR, then open https://github.com/gamesushi/folia/actions.
4. Find **Folia MVP — test and deploy GitHub Pages**. If no run started, use **Run workflow** and select `feat/content-export-and-style`.
5. Inspect the `verify` and `deploy` job logs. A successful `deploy` job provides the authoritative live `page_url`.
6. Open that URL. A likely project URL is `https://gamesushi.github.io/folia/`, but **do not mark deployed until it actually responds and the demo works**.

The action uploads `dist/` only after `npm ci`, typecheck, unit tests, book check, build and artifact checks pass. PRs execute verification but cannot deploy. The Pages deploy uses the official `actions/upload-pages-artifact@v3` and `actions/deploy-pages@v4` flow.

## Desktop / online smoke test
Record tested URL, commit SHA, browser/OS, exact time, pass/fail and screenshots:
- [ ] Site returns HTTP success and launches without blank screen or fatal console errors.
- [ ] Three original chapters display; cover/image assets load without 404.
- [ ] Table of contents scrolls to each chapter; no horizontal overflow.
- [ ] Select and copy Chinese prose; pasted text is accurate and contains no pinyin.
- [ ] Theme light / parchment / dark, font size, line height and width persist after reload.
- [ ] Reader position and bookmark restore after reload and font/window changes.
- [ ] Entity card opens and closes with keyboard and touch; reading location preserved.
- [ ] Chinese ruby can be toggled; formatting stays readable.
- [ ] Fire effect triggers only intentionally; never blocks text or creates layout shift.
- [ ] Sound is off initially; enabling allows deliberate playback; mute works.
- [ ] Plain reading mode hides enhancements while text and ordinary links remain.
- [ ] Verify on `prefers-reduced-motion` and with network throttling.
- [ ] Check browser console, network 404s, JS exceptions and unexpected requests.

## Real phone acceptance (not covered by emulator)
- [ ] iPhone Safari: portrait/landscape, safe area, address bar collapse, long-press selection/copy, entity card, ruby, audio playback via speakers.
- [ ] Android Chrome: same checks; verify Chinese serif fallback, back gesture, link/touch target precision.
- [ ] VoiceOver (iOS) and TalkBack (Android), optionally desktop NVDA: headings, TOC, cards, sliders, ruby announced sensibly and focus not trapped.
- [ ] Dark mode and effect disable on physical devices; no sudden audio.
- [ ] Save screenshots and OS/browser versions; paste concrete results below.

## Security/dependency follow-up
- Run `npm audit --json` on the exact CI lockfile and triage each alert. Historical report: 9 alerts, one critical Vite advisory; **not rechecked in this document**.
- Address dev dependency advisories in a separate focused PR with all tests.
- Review permissions, third-party content and licensing before larger public launch.

## Validation ledger template
| Date (JST) | SHA | URL | Device / Browser | Checklist IDs | Result | Screenshot/issue |
|---|---|---|---|---|---|---|
| — | — | Not yet published/verified | — | — | Not run | — |

Do not replace 'Not run' with 'Pass' without checking the actual deployed URL and device. The repository's prior Playwright results are strong pre-deploy evidence but not a substitute for live hosting and physical-device acceptance.
