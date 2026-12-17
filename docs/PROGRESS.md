# Folia v2 — development progress and handoff log

**Last updated:** 2026-12-17 (Asia/Tokyo); GitHub Pages deployment succeeded on Actions rerun  
**Repo:** `gamesushi/folia`  
**Default branch:** `feat/content-export-and-style`; reader MVP merged via [PR #2](https://github.com/gamesushi/folia/pull/2), merge SHA `86e9e9cf764e2ec7f63128ec152c70104aa3eaa2`  
**Reader MVP branch:** `feat/reader-mvp` (merged, branch may be deleted); original commits `4b6b10f`, `2ade47a`, `b0015a9`, `b5f23ac`  
**v2 MVP overall state: M01–M13 verified in Claude's recorded test environment; M14 documentation merged via PR #2. Real hosting and physical-device acceptance NOT YET verified.**

## Evidence policy
- **Done** = implementation exists and named acceptance/tests verified in a recorded environment.
- **Legacy verified by inspection** = old code exists; NOT complete in v2.
- **Planned** = agreed specification, no new implementation.
- **In progress** = code changes underway, not yet accepted.
- **Blocked** = named impediment with clear recovery.
- **Unverified** = appears present but not executed/tested in this audit.

## Existing code inventory (read-only GitHub inspection; not local test execution)
| Capability | Evidence | State |
|---|---|---|
| Legacy scene parser/branches/JS | `src/sushiml/parser.ts` | Legacy verified by inspection |
| Legacy scene execution | `src/sushiml/bridge.ts` | Legacy verified by inspection |
| Canvas particle text | `src/core/LayoutEngine.ts`, `src/render/Renderer.ts` | Legacy verified by inspection |
| CodeMirror Studio editor | `src/main.ts`, `src/editor/` | Legacy verified by inspection |
| Current-scene glossary | `src/ui/GlossaryPanel.ts` | Legacy verified by inspection |
| Standalone HTML scene player | `src/player/playerMain.ts` | Legacy verified by inspection |
| Legacy zero-render content export | `scripts/export-content.ts` | Legacy verified by inspection |
| daisyUI / theme structure | `package.json`, `src/theme.css` | Legacy verified by inspection |

Baseline rerun on 2026-12-16 at `28e813e`: typecheck, build and 149 unit tests passed. The legacy source files are unchanged since then; only the entry page and Vite config were renamed. After the rename the Studio was opened in Chromium from both its build and its dev server: canvas present, 19 nodes listed, no fatal banner, no page errors.

## MVP tracked checklist
Evidence names refer to `describe` blocks in `tests/e2e/*.spec.ts` (five browser projects) and files in `tests/unit/`.

| ID | Task | Status | Evidence |
|---|---|---|---|
| M01 | Manifest + 3+ Markdown chapters | Done | `compile-book.test.ts`; e2e 连续阅读 |
| M02 | DOM semantic prose | Done | `render-book.test.ts`; e2e 连续阅读, including DOM text = canonical text and a real copy and paste in three desktop engines |
| M03 | Continuous chapter scrolling | Done | e2e 连续阅读: whole book by scrolling, no horizontal overflow, desktop and mobile |
| M04 | TOC and chapter links | Done | e2e 目录与导航 |
| M05 | Settings persistence | Done | e2e 设置; `reader-state.test.ts` |
| M06 | Anchor and bookmark | Done | `anchor.test.ts`; e2e 位置与书签: reload, font size, width, ruby, plain mode, window resize |
| M07 | Tiny safe enhancement syntax | Done | `markdown.test.ts`; e2e 故障样书 |
| M08 | Entity registry + accessible card | Done | 6 entries of 3 types; e2e 知识卡片, 无障碍 |
| M09 | Manual Chinese ruby on/off | Done | e2e 注音; `markdown.test.ts` 注音分配 |
| M10 | One bounded fire effect | Done | e2e 火焰特效: no layout change, pointer passes through, canvas released, reduced motion, hidden tab |
| M11 | Opt-in audio + mute | Done | e2e 音效: no request or playback before consent, volume 0.4, silent after reload and after switching off |
| M12 | Static build / deploy | Done | e2e runs on the production build under `/some/sub/path/` with a strict CSP. **No real hosting provider has been tried** |
| M13 | Diagnostics + tests | Done | `book:check`; 77 new unit tests; 198 browser test runs |
| M14 | Docs + handoff | Done (merge verified) | PR #2 merged 2026-12-17; later deployment notes must stay current |

## Runbook — commands and last execution
Environment: Linux x64, Node 22.23.5, npm 10.9.9. Clean `npm ci` before the run, 2026-12-16, code at `b0015a9`.

| Command | Result |
|---|---|
| `npm ci` | exit 0 |
| `npm run typecheck` | exit 0 |
| `npm test` | 15 files, 226 tests passed (149 legacy + 77 new) |
| `npm run build` | exit 0. Reader JS 31.98 kB (11.70 kB gzip), CSS 11.85 kB (3.74 kB gzip) |
| `npm run test:e2e` | 198 passed, 2 skipped, 3.1 min. Chromium 158, Firefox 162, WebKit 27.2; Pixel 7 and iPhone 14 profiles |
| `npm run book:check` | sample book: no diagnostics |
| `npm run build:studio` | exit 0 |
| `node scripts/check-template.mjs`, `node scripts/e2e-export-check.mjs` | pass (legacy export; run after `build:studio`) |

The 2 skipped runs are drag-select-and-copy on the mobile profiles: long-press selection is an operating system gesture that cannot be reproduced by automation.

Each of the three code commits was also checked out separately and passes typecheck, unit tests and build.

**Accessibility:** axe finds no violations in prose, card, contents and settings, in all three themes and all five projects.

**Long book:** a generated book of 120 chapters, 543,103 characters and 12,454 blocks, Chromium, 390 px wide viewport:

| | Normal | 4x CPU slowdown |
|---|---|---|
| Open to first frame | 0.66 s | 2.3 s |
| Scroll frame, median / p95 | 16.7 / 17.0 ms | 16.6 / 19.5 ms |
| One font-size step | 0.34 s | 1.46 s |

## Not verified
- **Physical phones and tablets.** Mobile results come from emulated profiles. Check long-press selection, address bar behaviour, safe areas and tap accuracy on real iOS and Android devices.
- **Screen readers.** Roles, names, focus and axe are covered; VoiceOver, TalkBack and NVDA have not been used. Some read ruby text twice.
- **How the sound actually sounds.** Playback is triggered and the file decodes; nobody has listened to it on speakers.
- **Real hosting** on GitHub Pages, Cloudflare Pages or Vercel.
- **Fonts on Windows, macOS, iOS and Android.** Tests used Noto CJK. The font stack falls back to system serif fonts; Android usually has no Chinese serif font and will show sans-serif.

## Known issues and risks
| Item | Effect | Suggestion |
|---|---|---|
| All chapters are in the DOM | Dragging the font slider lags in books of several hundred thousand characters on slow phones | Mount distant chapters lazily (D-025) |
| Chinese `*emphasis*` is slanted | Legible, but not how Chinese books mark emphasis | Use a Kai typeface where installed |
| Position on a tall illustration | After reload the view returns to the top of the illustration | Store a fraction for blocks without text |
| Dependency advisories | `npm audit` reports 9 (1 critical in `vite` 8.0–8.1.6), all present before this work. `vite`, `postcss`, `nanoid` and the test tools are build-time only and not in the deployed reader | Upgrade in a separate PR |
| No repository licence | Reuse terms for code and sample book are undefined | Owner decision |

## Next action for remote developer
1. Owner: review and merge the `feat/reader-mvp` pull request.
2. Deploy `dist/` to the chosen static host; open it on one iPhone and one Android phone and go through "Acceptance walkthrough" in [MVP-SPEC.md](MVP-SPEC.md). Record the results here.
3. `npm audit fix` in its own PR, then rerun every command in the runbook.
4. Add CI that runs typecheck, unit tests, build and `test:e2e --project=desktop-chromium` on pull requests.
5. Then pick one: lazy chapters for long books, or author-assigned block IDs plus a JSON Schema so the format can be frozen (ROADMAP stage D).

## Session ledger (append-only)
### 2026-12-17 — documentation baseline
- **Contributor:** ChatGPT (GitHub connector), docs-only.
- **Scope:** consolidated prior product discussions into v2 architecture, MVP, syntax, entity/ruby, effects, AI/distribution, roadmap and agent handoff documents.
- **Code changed:** none.
- **Tests run:** none; no local CI environment used.
- **Known risks:** default branch named `feat/content-export-and-style`, legacy content, old docs may imply v2 readiness, packaging and syntax not finalized.
- **Next owner:** implementer of M01/M02 after read-only review and build baseline.
- **PR:** https://github.com/gamesushi/folia/pull/1 (open when this entry was written; merged later as `28e813e`).
- **Initial documentation commit:** `f8546281b3124c9562f2829e02d690b71c9f7044` (progress log updated in a follow-up commit).

### 2026-12-16 — Reader MVP, stages 0 and A–C
- **Contributor / branch / PR:** Claude / `feat/reader-mvp` / no PR yet: the session had read access to the repository only, and pushing was refused with HTTP 403. The branch is delivered as a git bundle.
- **Commits:** `4b6b10f` content model, compiler, sample book; `2ade47a` reader, entry switch; `b0015a9` unit and browser tests; documentation commit after them.
- **Task IDs:** M01–M13 done, M14 in progress.
- **Main files:** `src/core/model/`, `src/compiler/`, `src/reader/`, `src/knowledge/`, `src/immersion/`, `src/app/`, `tools/`, `books/letters-in-the-forest/`, `tests/`, `index.html`, `vite.config.ts`, `playwright.config.ts`, `package.json`.
- **Renamed, content kept:** `index.html` -> `studio.html`, `vite.config.ts` -> `vite.studio.config.ts`, `README.md` -> `docs/legacy/SUSHIBOOK-STUDIO.md`.
- **Tests:** see the runbook above.
- **Defects found by the new tests and fixed before commit:** enhancement syntax swallowed following text (token events were not edited in place); settings sliders had no accessible name; panel headers counted as duplicate page banners; a position in the gap between paragraphs resolved to the previous paragraph.
- **Decisions/deviations:** D-017 to D-030 in [DECISIONS.md](DECISIONS.md).
- **Blockers:** GitHub write access.
- **Next smallest step:** push the branch, open the pull request, owner review.

### 2026-12-17 — Pages deployment automation & live acceptance preparation
- **Contributor / branch:** ChatGPT / `ops/pages-deploy-and-acceptance` (review PR planned).
- **Prior merged work:** Folia Reader MVP merged in [PR #2](https://github.com/gamesushi/folia/pull/2), merge commit `86e9e9cf764e2ec7f63128ec152c70104aa3eaa2`.
- **Files added:** `.github/workflows/pages.yml`; `docs/DEPLOYMENT-ACCEPTANCE.md`. **File modified:** `docs/PROGRESS.md`.
- **Objective:** CI typecheck + unit tests + book check + static build + GitHub Pages automatic deployment on pushes to current default branch; live and mobile acceptance checklist.
- **Status:** Implementation submitted for review. No workflow run or deployed page verified yet.
- **Tests:** NOT RUN by this contributor; the current execution environment cannot clone GitHub or install dependencies. Prior 226 unit / 198 browser test results are from Claude's separate development environment, not independently rerun here.
- **Owner dependency:** GitHub repository Settings → Pages → Source = GitHub Actions. Then workflow must run successfully and expose actual `page_url`.
- **Next step:** review/merge deployment PR, enable Pages, inspect workflow logs, visit actual URL and perform physical iPhone/Android checklist. Record outcomes in `docs/DEPLOYMENT-ACCEPTANCE.md`.
- **Known deferred risks:** 9 historical npm audit alerts including 1 critical Vite development dependency; actual security state not rechecked.

### 2026-12-17 — GitHub Pages first real CI/deploy attempt (post-merge)
- **Contributor:** ChatGPT, GitHub Actions logs inspected.
- **PR:** [#3](https://github.com/gamesushi/folia/pull/3) merged; commit `71e34663cb86a8c94d1dd6bf30cfa7d780acd5bb`.
- **Workflow:** https://github.com/gamesushi/folia/actions/runs/49990133059
- **Verified CI results:** `npm ci`, `npm run typecheck`, `npm test`, `npm run book:check`, `npm run build`, artifact check, and upload artifact all **SUCCESS** in GitHub Actions `verify` job.
- **Deploy result:** **FAILED** at `actions/deploy-pages@v4`: HTTP 404 on create Pages deployment; log explicitly instructs enabling GitHub Pages at https://github.com/gamesushi/folia/settings/pages.
- **Owner unblock:** GitHub repository Settings → Pages → Build and deployment → Source = **GitHub Actions**. Then re-run failed jobs or re-run workflow.
- **Live URL / device tests:** NOT VERIFIED; do not claim publicly deployed. See `docs/DEPLOYMENT-ACCEPTANCE.md`.
- **Next:** after Pages enabled, rerun deployment, inspect deployed URL and run online/mobile checks.

### 2026-12-17 — GitHub Pages enabled; deployment successful
- **Contributor:** ChatGPT, verified with GitHub Actions run/job logs.
- **Run:** https://github.com/gamesushi/folia/actions/runs/49990133059 (rerun failed jobs after owner enabled GitHub Actions as Pages source).
- **Publish result:** `Publish to GitHub Pages` **SUCCESS**; `actions/deploy-pages@v4` reported `Reported success!`, environment URL `https://gamesushi.github.io/folia/`.
- **Build result:** prior `verify` job **SUCCESS** (`npm ci`, typecheck, tests, book check, build, artifact check and upload).
- **Scope of verification:** hosting platform confirms successful deployment, but live browser page rendering, interactive reader behavior and real device tests **NOT independently verified** by this session; web URL retrieval failed in available environment. This does not indicate the deployed site is broken.
- **Next:** open live URL in desktop Safari/Chrome, confirm assets and interaction checklist in `docs/DEPLOYMENT-ACCEPTANCE.md`; test iPhone Safari, Android Chrome, VoiceOver/TalkBack, sound playback and record actual results.
- **Workflow warning:** `actions/deploy-pages@v4` logged Node 20 deprecation (runner forced Node 24); non-blocking but track dependency action updates.

## Progress update template
~~~markdown
### YYYY-MM-DD — <short task>
- Contributor / branch / PR / commit:
- Task IDs:
- Actual files changed:
- Status: Planned / In progress / Unverified / Done / Blocked
- Tests: <command>, <environment>, <pass/fail/NOT RUN>
- Acceptance evidence:
- Decisions/deviations:
- Risks/blockers:
- Next smallest step:
~~~
