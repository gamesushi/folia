# Folia MVP — product contract

**Decision date:** 2026-12-17. **State:** implemented on `feat/reader-mvp`; per-item evidence in [PROGRESS.md](PROGRESS.md).  
**Purpose:** one shareable web reading experience demonstrating why Folia differs from a plain Markdown renderer.

## MVP outcome
A reader can open a **self-contained deployed static site** with a short original multi-chapter story, scroll naturally through formatted text, toggle typography and immersion, click a character name to see a useful card, enable/disable Chinese pinyin for pre-annotated words, and activate one tasteful spell/fire effect (with optional SFX on explicit user consent). The site works without AI or backend.

## P0 — must ship
| ID | Feature | Acceptance |
|---|---|---|
| M01 | Book manifest + Markdown chapter loader | 3+ chapters, correct order and headings, UTF-8 CJK |
| M02 | Semantic DOM renderer | Text selectable/copyable; headings, paragraphs, emphasis, links, quotes, lists, images; no glyph Canvas |
| M03 | Continuous reading | Scroll across chapters without scene buttons, desktop/mobile usable |
| M04 | TOC + navigation | Chapter links, active chapter, back to last reading position |
| M05 | Reading settings + persistence | font size, line spacing, content width, light/parchment/dark, settings survive reload |
| M06 | Stable position/bookmark | chapter/block/offset anchor persisted, reasonable restore after reflow |
| M07 | Small safe inline enhancement parser | entity ref, ruby, FX/SFX with graceful fallback; Markdown links unbroken |
| M08 | Knowledge cards | at least 3 character/place/item entries, clickable inline ref, mobile accessible drawer, return to text |
| M09 | Ruby/pinyin | native HTML ruby for manually authored Chinese examples, toggle on/off; source text unaffected |
| M10 | One visual effect demo | `fire` tied to a span, optional click or intentional focus; limited lifetime, off switch, reduced motion |
| M11 | Optional audio | explicit user enable/gesture, mute and sane volume; no autoplay |
| M12 | Static deploy/export | `npm run build` yields usable asset-relative site; works without external backend |
| M13 | Basic diagnostics and tests | missing refs/assets warn without dropping text; parser/reader/e2e smoke tests |
| M14 | Documentation and handoff | updated AGENTS, README navigation, PROGRESS, test log, known limitations |

## Suggested MVP fixture
An **original** three-chapter magical short story (not unauthorized copyrighted book content), with at least 3 entities, 2 ruby samples, one fire cue, one image with alt text, one missing-resource test fixture, and a working plain-text mode.

## Acceptance walkthrough (human)
1. Open desktop and narrow mobile viewport; scroll 3 chapters naturally.
2. Use TOC to jump, reload; location restores approximately.
3. Select/copy a paragraph and open a standard external Markdown link.
4. Tap entity name; card opens without navigating away; close returns to reading.
5. Toggle pinyin, change font size; line breaks adapt and text remains legible.
6. Trigger fire once intentionally; it doesn't obscure selectable text or cause layout shift.
7. Disable immersive effects, set reduced motion, mute audio, reload: no surprise playback.
8. Disconnect network after loading cached/local build as applicable; static build must not require a backend (full offline PWA is deferred).
9. Run and record test/typecheck/build results; no false green statuses.

## Explicitly deferred from MVP
Auto-pinyin/polyphone disambiguation (manual ruby in MVP), narration sync, full spoiler fact-level gating, encyclopedia/search graph, maps/timelines, quizzes, 3D, advanced FX engine/ambient mixing, import EPUB, `.folia` package, one-file HTML, full CLI, visual Studio, AI Director, accounts, PWA offline cache and native app.

## MVP sequencing
- **Slice A / Reader foundation:** M01–M06, M12, basic tests. Must be independently demoable.
- **Slice B / Differentiation:** M07–M11, fixture and fallback. Keep only one effect.
- **Slice C / Quality and release:** M13–M14, mobile/accessibility/performance audit, deployment check.

**Stop rule:** do not expand scope until the 14 P0 acceptance rows are verified in a real browser. If implementation capacity is constrained, prioritize A then knowledge/ruby, and reduce effects rather than compromise text reliability.
