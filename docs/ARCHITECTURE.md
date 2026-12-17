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

## Reader architecture (implemented 2026-12-16)
~~~
books/<slug>/ (book.yaml, chapters/*.md, entities/**/*.yaml, assets/)
  -> src/compiler   micromark + enhancement extension -> mdast -> whitelist conversion
  -> Book           plain JSON model, src/core/model/book.ts
  -> tools/book-plugin.ts writes dist/books/<slug>/book.json and the referenced assets only
  -> src/reader     fetches book.json, renders semantic DOM, tracks position, stores reader state
       -> src/knowledge (card)   src/immersion (fire, sound)
~~~

**Compilation happens at build time**, so the deployed reader carries no Markdown or YAML parser (about 12 KB of JavaScript, gzipped) and broken books fail in the terminal instead of in front of a reader. The compiler touches neither DOM nor file system; it reads through the `BookSource` interface, so an editor preview can reuse it in the browser.

**Dependency direction:** `core/model` <- `compiler`; `core/model` <- `reader` <- `app`. Feature modules never change prose layout. The reader must not import `compiler` or any legacy module.

### Module map
~~~
src/core/model/   book, text (canonical plain text), anchor, settings, urlPolicy
src/compiler/     compileBook, markdown, enhancementSyntax, ruby, softBreak, blockId, source, diagnostics
src/reader/       reader (controller), renderBook, textPosition, viewport, storage, dom, ui/
src/knowledge/    entityCard
src/immersion/    cueController, fire, soundPlayer
src/app/          main, reader.css
tools/            book-plugin (Vite), node-source, check-book, generate-spell-sound
~~~

## Legacy-to-v2 mapping
| Legacy | MVP treatment |
|---|---|
| Scene progress/ChoiceUI | Excluded from the reader; code kept |
| Pretext/LayoutEngine | Not used; the browser owns line breaking |
| p5/Particle/EffectLibrary | Only the idea was reused (bounded offsets around an anchor, flicker over time). The classes are tied to p5 and to glyph particles, so `src/immersion/fire.ts` is a small standalone canvas effect |
| CodeMirror EditorPanel | Untouched; reuse for Studio later |
| mitt | Not used in the reader: one controller with direct callbacks is simpler at this size |
| Zustand | Used (`zustand/vanilla`) for the reading settings store; old gameStore untouched |
| old GlossaryPanel | Type labels (人物 / 地点 / 物品) carried over; data now comes from entity files |
| HTML export | Untouched; single-file export of the reader is deferred |
| legacy README/docs | README moved to `docs/legacy/`; root planning documents left in place |

## Reader model
Book -> Chapter -> ContentBlock -> ContentNode, with `Enhancement` attached to a run of text. Removing every enhancement leaves complete prose.

**Block IDs** are derived from block type and canonical plain text. Inserting, deleting or moving other blocks, or annotating existing text, does not change them. Editing a block changes its ID; the anchor then recovers.

**ReadingAnchor** = `bookId, chapterId, blockId, offset, quote, blockIndex`. `offset` counts UTF-16 code units of the canonical plain text (ruby annotations, captions and image alternatives excluded) and never splits a surrogate pair. Resolution order: block ID, then nearest block containing `quote`, then `blockIndex`, then chapter start.

**Reading line:** a fixed line 72 px below the top of the window. The current position is the first character whose box ends below it. After any programmatic scroll the target position is held until the reader scrolls, so repeated setting changes do not drift.

**Reader state** lives in `localStorage` under `reader:v1:settings`, `reader:v1:progress:<bookId>`, `reader:v1:bookmarks:<bookId>` and `reader:v1:hint:<name>`, falling back to memory when storage is unavailable.

## Focus and effects
`CueController` owns every effect and sound. Effects draw on a canvas in a layer **between the page background and the prose**, with `pointer-events: none`, so they cannot cover text, move it or intercept selection. Trigger is a click, Enter or Space. Effects stop when finished, when switched off, when typography changes, when the tab is hidden and when the reader is destroyed. With `prefers-reduced-motion` the word changes colour briefly and no canvas is created.

Clickable words are `span role="button"`, not `button`: text inside buttons does not wrap across lines or take part in selection and copying in most browsers.

## Security
- Conversion is a whitelist. Raw HTML never becomes markup: it is shown as text and reported.
- DOM is built with `createElement` and text nodes only; there is no HTML string entry point.
- Links: `https`, `http`, `mailto` and in-book chapters. External links open with `noopener noreferrer`.
- Images and audio: only files inside the book's `assets/` with allowed extensions. The compiler can read only paths listed by `BookSource`, and the Node implementation does not follow symbolic links.
- Link and asset rules are applied again at render time, because `book.json` is data fetched at runtime.
- Browser tests run under `default-src 'none'; script-src 'self'; …` and fail on any external request.

## Test strategy
- `npm test`: Vitest. Syntax, diagnostics, security cases, anchors, storage, and rendering in jsdom. Legacy tests run in the same command.
- `npm run test:e2e`: Playwright against the production build, served from a sub-path by `tests/e2e/static-server.mjs`, in desktop Chromium, Firefox and WebKit plus mobile Chromium and WebKit. Any console error, failed request or external request fails the test.
- `tests/fixtures/broken-book` contains one of every authoring and asset failure. It is added to the test build only, through `READER_EXTRA_BOOKS`.

Record exact command and environment in `PROGRESS.md`.

## Migration risk
Legacy v1 syntax is not automatically convertible to a linear book: branches, conditionals, JS state and loops may require editorial decisions. Preserve v1 as archive, offer migration report later, and start v2 with an original Markdown example.
