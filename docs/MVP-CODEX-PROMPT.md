# Codex assignment: Folia MVP implementation

Copy this file as the remote agent's implementation brief. **Read AGENTS.md and the other docs first; do not assume the work here has been completed.**

## Mission
Evolve the repository formerly known as SushiBook into **Folia MVP**, a reading-first, static-web enhanced ebook demo. Ship working vertical slices, not a giant speculative rewrite.

## Known starting repository
`gamesushi/folia` was inspected on 2026-12-17 with default branch `feat/content-export-and-style` (HEAD `87a23940984c4412d6e31acecf5b9ebddf16595d`). Current code is a legacy `SushiMLStoryManager` + p5 Canvas glyph renderer + CodeMirror editor + scene HTML exporter, not a v2 continuous reader. Actual branch may advance; verify before changing anything.

## Stage 0: audit and protect
- Examine `git status`, branch, upstream, git history and all affected modules.
- Read old root README/docs and all files referenced by `docs/HANDOFF.md`.
- Run `npm ci`, `npm run typecheck`, `npm test`, `npm run build`; save exact baseline results.
- Preserve old code, demo and prior commits; no forced Git operation, branch deletion or unreviewed PR merge.
- Write a concise migration map: reuse, isolate, replace or defer.

## Stage A: prove reading
- Add manifest-driven Markdown book with 3+ original chapters.
- Use an AST-aware Markdown parser, preserve heading/paragraph/links/lists/quotes/images and source mapping.
- New semantic DOM continuous reader, true selectable/copyable text, responsive on desktop/mobile, no Canvas glyph prose.
- TOC, chapter navigation, typography/theme controls, stable chapter/block anchors, bookmarks/progress and restoration.
- Reader state outside book sources; simple storage adapter.
- Static production build works with relative asset paths and no API/server dependency.
- Include unit tests and browser smoke tests, not just compilation.

## Stage B: prove enhancements
- Implement only the safe, tested subset of proposed `[word]{ref="..."}`, `ruby`, `fx` and optional `sound`; don't indiscriminately regex replace Markdown into HTML. Distinguish ordinary links; sanitize HTML/URLs.
- 3+ data-driven entity cards, keyboard and mobile accessible, close without losing position.
- Native HTML Ruby/pinyin toggles, manually specified source first; do not falsely claim automatic polyphone correction.
- One bounded `fire` effect (click/intentional trigger), no layout shift or intercepted pointer selection; reduced-motion and master off.
- Optional bundled, licensed short SFX only after consent/gesture, with mute, sane default level, no autoplay.
- Missing refs/assets keep full display text and produce diagnostics; offer plain reading mode.

## Stage C: quality and deliver
- Test mobile and desktop layout, clipboard selection, external links, TOC and scrolling, anchors after reflow, card a11y, ruby wrapping, sound consent, motion toggle, failure fallbacks, static deployment.
- Run actual `npm test`, `npm run typecheck`, `npm run build`, record environment/outputs.
- Update `docs/PROGRESS.md` per merged task, `docs/DECISIONS.md` for schema choices, architecture docs where changed.
- Summarize files, commits, confirmed passes/failures, incomplete items and next smallest deliverable. A claimed Done task requires proof.

## MVP *non-goals*
No branching narrative/variables/JS, full graph/timeline, automatic pinyin, AI content generator, full Studio, 3D, native apps, payment, cloud sync, EPUB import or `.folia` packaging. If a feature is tempting but not in `docs/MVP-SPEC.md`, document it as deferred.

## Work style
Prefer a minimal independent v2 reader route over entangling old StoryManager/Renderer. Maintain a runnable branch between steps. Small commits and reviewable PRs. Avoid installing unnecessary dependencies. Choose canonical data model and AST syntax with tests, and log any changed design proposal. Never publish user content to external services without permission.

## Required final response
- Verified functionality demo and commands.
- Current status of M01–M14, with evidence.
- Changed files / commits / PR references.
- Known bugs, risks and deferred features.
- Next specific tasks for the next remote developer.
