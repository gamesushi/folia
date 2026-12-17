# Technical architecture and migration

## Inspected baseline (default branch at document creation)
Branch: `feat/content-export-and-style` at `87a23940984c4412d6e31acecf5b9ebddf16595d` (2026-12-17 inspection). This is a **read-only repository inspection**, not a successful build/test run.

Observed `package.json`: TypeScript 6, Vite 8, Vitest 4, p5 2, Pretext, CodeMirror 6, mitt, Zustand 5, Tailwind/daisyUI. Scripts: `npm run dev`, `npm run build`, `npm run typecheck`, `npm test`, `npm run export:content`.

### Existing runtime facts
- `src/main.ts`: editor, SushiMLStoryManager, LayoutEngine, p5 Renderer, theme/background, glossary, story switching.
- `src/sushiml/parser.ts`: old scene grammar `##`/`###`, choices, jumps, JS expressions, variants, marked words.
- `src/sushiml/bridge.ts`: scene-oriented execution/commands and state.
- `src/core/LayoutEngine.ts`: Pretext glyph positioning and metadata, not semantic browser DOM prose layout.
- `src/render/Renderer.ts`: Canvas character particles, sentence animation.
- `src/ui/GlossaryPanel.ts`: current-scene marks, not full cross-chapter entity cards.
- `src/player/playerMain.ts`: standalone HTML scene player; keyboard/touch replay choices.
- `scripts/export-content.ts`: useful legacy zero-render exports (SSML/terminal/JSON) via old parser.
- `src/stories/demo.sushi`, `yueluowa.sushi`: legacy demonstrations, not v2 continuous-reader fixture.
- Existing root documents contain historic v1 milestones; do not transfer their completed status to v2.

## Target architecture
~~~
Source Markdown + manifest + entities + assets
  -> Markdown parser and Folia enhancement plugin
  -> validated, source-mapped Book AST / normalized IR
  -> semantic DOM Reader + reader state / storage
  -> optional Knowledge / Ruby / FX / Audio plugins
  -> static web export (MVP)
~~~

**Dependency direction:** core model -> compiler -> reader; feature modules consume narrowly scoped reading/context events, never alter primary text layout. Studio/CLI build on compiler+reader rather than owning the source of truth.

## MVP module placement (proposal)
~~~
src/
  core/model/        Book, Chapter, Block, Inline, Enhancement, Anchor
  compiler/          markdown parser, enhancement parser, validators
  reader/            DOM renderer, TOC, progress, settings, storage
  knowledge/         entity loader and small accessible card UI
  assistance/        native ruby and visibility toggle
  immersion/         one bounded fire overlay and optional SFX
  app/               reader entrypoint / sample book
books/demo/           book.yaml, chapters/*.md, entities/*.yaml, assets/
docs/                 product, implementation, progress, decisions
tests/                parser, persistence and browser smoke
~~~
Existing source names can remain until the migration is proven. Do not demand a full folder rename in a single diff.

## Legacy-to-v2 mapping
| Legacy | MVP treatment |
|---|---|
| Scene progress/ChoiceUI | Exclude from new reader route; preserve old code/history until validated |
| Pretext/LayoutEngine | Not used to lay out new main body; browser DOM owns line breaking |
| p5/Particle/EffectLibrary | Optionally reuse **isolated** fire effect implementation; no full-screen glyph loop |
| CodeMirror EditorPanel | Reuse later for Studio, not required for Reader route |
| mitt | Event boundary if useful; no monolithic event god-object |
| Zustand | Scoped reader preferences possible; not mandatory to preserve old gameStore |
| old GlossaryPanel | Extract UI conventions if useful; implement entity-based card data |
| HTML export | Investigate compatibility; MVP requires standalone static site, not necessarily single-file |
| legacy README/docs | Preserve as historical; add clear new docs and later update README with compatibility notes |

## Reader model
Book -> Chapter -> Blocks -> Inline nodes. Blocks have stable IDs; source mappings should survive minor edits. ReadingAnchor = bookId + chapterId + blockId + text offset (with optional text context for recovery). Avoid percent-only progress. Rendering should be semantic HTML. No per-character spans for main prose. `<ruby><rb>…</rb><rt>…</rt></ruby>` or appropriate modern ruby markup for pre-annotated runs.

## Focus and effects
A single bounded effect host sits above or behind content using pointer-events:none. It must not move text or intercept selection. Trigger by deliberate click initially; focus/visibility trigger only if tested to avoid repeated audio while scrolling. Respect motion and sound preferences; stop on unmount/tab hidden.

## Security
Markup is untrusted. Explicitly define an allowed syntax and attributes. Sanitize or forbid raw HTML. Prevent arbitrary JS/URL schemes; do not evaluate legacy expressions in new book content. Images/audio load only from allowed book assets or deliberately permitted URLs. Safe error fallback preserves text.

## Test strategy
Unit tests for parser, fallback, ID persistence, resource resolution; browser tests for mobile layout, selection, links, cards, ruby, effect toggles, scroll restoration, build deployment path. Record exact command and environment in `PROGRESS.md`.

## Migration risk
Legacy v1 syntax is not automatically convertible to a linear book: branches, conditionals, JS state and loops may require editorial decisions. Preserve v1 as archive, offer migration report later, and start v2 with an original Markdown example.
