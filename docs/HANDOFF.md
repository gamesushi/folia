# Remote handoff: where to start

> **Goal:** another person or Codex agent can work without chat history. This file intentionally separates the v2 design from actual legacy repository state.

## Current snapshot (2026-12-16)
- GitHub: https://github.com/gamesushi/folia (private at inspection).
- Brand: **Folia is a provisional working name**, company GameSushi.
- Default branch: `feat/content-export-and-style`, HEAD `28e813e` (documentation PR #1 is merged).
- Reader MVP: branch `feat/reader-mvp`, built on that HEAD. Not merged; needs owner review.
- `npm run dev` / `npm run build` are the new reader. The legacy Studio runs with `npm run dev:studio` at `/studio.html`; its source is unchanged.
- Read `AGENTS.md`, `docs/PROGRESS.md`, `docs/MVP-SPEC.md`, `docs/DECISIONS.md` first.

## First tasks (strict order)
1. Verify branch, clean working tree, recent commits and unmerged work.
2. Run `npm ci`, `npm run typecheck`, `npm test`, `npm run build`, then `npx playwright install` and `npm run test:e2e`. Compare with the counts in PROGRESS.md.
3. Open the built reader on a real phone and walk through "Acceptance walkthrough" in [MVP-SPEC.md](MVP-SPEC.md).
4. Take the first open item under "Next action" in [PROGRESS.md](PROGRESS.md).

## How the reader fits together
~~~
books/<slug>/  --tools/book-plugin.ts-->  dist/books/<slug>/book.json + referenced assets
                 (src/compiler)                         |
                                                        v
index.html -> src/app/main.ts -> src/reader/reader.ts (controller)
                                   |- renderBook.ts      Book -> semantic DOM
                                   |- viewport.ts        scroll position <-> ReadingAnchor
                                   |- storage.ts         settings, progress, bookmarks
                                   |- ui/                toolbar, contents, settings, toast
                                   |- ../knowledge/      entity card
                                   `- ../immersion/      cue controller, fire, sound
~~~

## Files worth reading
- Model and rules: `src/core/model/book.ts`, `anchor.ts`, `text.ts`.
- Syntax: `src/compiler/enhancementSyntax.ts` (micromark extension), `markdown.ts` (whitelist conversion and diagnostics).
- Behaviour: `src/reader/reader.ts`, `viewport.ts`.
- Expected behaviour as executable examples: `tests/unit/markdown.test.ts`, `tests/e2e/*.spec.ts`.
- Legacy, for migration only: `src/main.ts`, `src/sushiml/`, `src/core/LayoutEngine.ts`, `src/render/Renderer.ts`, `src/player/playerMain.ts`.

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
