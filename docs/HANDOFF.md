# Remote handoff: where to start

> **Goal:** another person or Codex agent can work without chat history. This file intentionally separates the v2 design from actual legacy repository state.

## Current snapshot
- GitHub: https://github.com/gamesushi/folia (private at inspection).
- Brand: **Folia is a provisional working name**, company GameSushi.
- Current default branch at audit: `feat/content-export-and-style`, HEAD `87a23940984c4412d6e31acecf5b9ebddf16595d`.
- Actual implementation: legacy SushiBook Studio with scene/choice logic, p5 character particles, CodeMirror, style/theme UI, SSML/terminal/JSON export and HTML scene player.
- Folia 2.0 **is a planned redesign**, and the new continuous DOM book reader/MVP are not verified implemented.
- Read `AGENTS.md`, `docs/PROGRESS.md`, `docs/MVP-SPEC.md`, `docs/DECISIONS.md` first.

## First tasks (strict order)
1. Verify branch, clean working tree, recent commits and unmerged work; inspect existing scripts.
2. Run `npm ci`, `npm run typecheck`, `npm test`, `npm run build` locally, record results, do not assume historical claims still hold.
3. Preserve legacy history; use a feature branch/PR for the v2 reader, no destructive resets.
4. Implement **M01 + M02** first; make a 3-chapter Markdown example with selectable semantic DOM paragraphs.
5. Then navigation, persistence and settings (M03–M06).
6. Only after reader works add entity card, manual pinyin ruby, one fire cue and optional audio (M07–M11).
7. Verify static build/mobile/accessibility, update `docs/PROGRESS.md` with precise evidence before handoff.

## Files worth reading
- `package.json`, `README.md`, `src/main.ts`.
- `src/sushiml/parser.ts`, `src/sushiml/bridge.ts`, `src/sushiml/types.ts`.
- `src/core/LayoutEngine.ts`, `src/render/Renderer.ts`.
- `src/ui/GlossaryPanel.ts`, `src/player/playerMain.ts`, `scripts/export-content.ts`.
- `src/stories/demo.sushi`, `src/stories/yueluowa.sushi`.
- Historical root SushiBook project review/restructure documents — useful for older behavior, not the new product contract.

## Critical constraints
- No VN branching/JS evaluation in book content.
- New reader text must be real DOM HTML; don't repurpose Canvas glyph renderer as the core.
- No audio autoplay. Motion must be optional.
- Content without enhancements must remain complete and readable.
- Do not substitute invented test results for tool/CI evidence.
- Author-facing book source and reader state are separate.
- Brand/extension/package are provisional, and `.folia` should not ship prematurely as a stable format.

## Handoff success
A remote developer should be able to: find the next unchecked MVP item; see the current version's actual capabilities; reproduce tests; identify the module to modify; submit a PR; update PROGRESS; identify the following task **without rereading a ChatGPT conversation**.
