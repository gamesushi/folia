# Folia v2 — development progress and handoff log

**Last documentation audit:** 2026-12-17  
**Repo:** `gamesushi/folia` (private at inspection)  
**Inspected default branch:** `feat/content-export-and-style`  
**Inspected HEAD:** `87a23940984c4412d6e31acecf5b9ebddf16595d`  
**Documentation work:** `docs/folia-v2-mvp-handoff` — [PR #1](https://github.com/gamesushi/folia/pull/1), **OPEN / unmerged** at documentation creation.  
**v2 MVP overall state: PLANNED, NOT SHIPPED.**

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
| DOM continuous book reader | No code verified | Planned |
| Markdown-driven book manifest | No code verified | Planned |
| v2 entity cards | No code verified | Planned |
| Manual ruby toggle | No code verified | Planned |
| Isolated fire/SFX on DOM text | No code verified | Planned |

**Important:** Historical documents describe earlier successful test runs (113, 122 tests etc.), but those results were not rerun in this audit and are not v2 acceptance evidence.

## MVP tracked checklist
| ID | Task | Status | Evidence / next action |
|---|---|---|---|
| M01 | Manifest + 3+ Markdown chapters | Planned | define schema and fixture |
| M02 | DOM semantic prose | Planned | new reader route |
| M03 | Continuous chapter scrolling | Planned | mobile + desktop acceptance |
| M04 | TOC and chapter links | Planned | reader navigation |
| M05 | Settings persistence | Planned | theme/typography |
| M06 | Anchor and bookmark | Planned | stable IDs and restore |
| M07 | Tiny safe enhancement syntax | Planned | AST tests / fallback |
| M08 | Entity registry + accessible card | Planned | 3 entities minimum |
| M09 | Manual Chinese ruby on/off | Planned | native HTML ruby |
| M10 | One bounded fire effect | Planned | no layout shift |
| M11 | Opt-in audio + mute | Planned | no autoplay |
| M12 | Static build / deploy | Planned | actual output verification |
| M13 | Diagnostics + tests | Planned | command logs and browser tests |
| M14 | Docs + handoff | In progress | documentation PR; accepted only after merge |

## Runbook — commands and last execution
~~~sh
npm ci
npm run typecheck
npm test
npm run build
npm run dev
~~~
**Current audit execution:** not executed; GitHub connector inspects files only. No green build/test claim. Next developer must run locally and paste results here.

## Next action for remote developer
1. Resolve/merge the docs PR after review (if open).
2. Audit current default branch and reproduce existing tests/build.
3. Create a safe v2 branch or commit plan, preserving legacy sample behavior/history.
4. Implement M01 + M02: basic manifest, Markdown parser and **independent semantic DOM reader**, with a fresh original three-chapter fixture. Show working desktop/mobile screenshots or e2e output before adding effects.
5. Update this ledger, mark only evidenced items Done, link exact SHA/PR and test results.

## Session ledger (append-only)
### 2026-12-17 — documentation baseline
- **Contributor:** ChatGPT (GitHub connector), docs-only.
- **Scope:** consolidated prior product discussions into v2 architecture, MVP, syntax, entity/ruby, effects, AI/distribution, roadmap and agent handoff documents.
- **Code changed:** none.
- **Tests run:** none; no local CI environment used.
- **Known risks:** default branch named `feat/content-export-and-style`, legacy content, old docs may imply v2 readiness, packaging and syntax not finalized.
- **Next owner:** implementer of M01/M02 after read-only review and build baseline.
- **PR:** https://github.com/gamesushi/folia/pull/1 (open; not merged as of this log).
- **Initial documentation commit:** `f8546281b3124c9562f2829e02d690b71c9f7044` (progress log updated in a follow-up commit).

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
