# Folia — AI / Remote Developer Entry Point

> **Read this before editing code.** Folia is a **provisional working name** for the former SushiBook project. The repository is `gamesushi/folia`; do not rename it, change package IDs, the extension, or domain automatically.

## Current truth (2026-12-16)
- **Product direction:** continuous-reading-first, AI-native enhanced ebook engine.
- **Main entry (`index.html`, `npm run dev`):** the continuous DOM reader MVP. It compiles `books/*` (Markdown + YAML) at build time and renders semantic HTML. Status of each requirement is in `docs/PROGRESS.md`.
- **Legacy (`studio.html`, `npm run dev:studio`):** the SushiBook scene/choice Canvas particle Studio, source unchanged, not part of the reader build.
- **Documentation:** `docs/README.md` is the entry point; `docs/PROGRESS.md` records verified work and next steps.

## Where things live
| Path | Contents |
|---|---|
| `src/core/model/` | Book model, reading anchor, settings, URL policy. No DOM, no I/O |
| `src/compiler/` | Markdown + YAML -> Book, diagnostics. No DOM, no file system |
| `src/reader/` | DOM rendering, position tracking, storage, panels |
| `src/knowledge/`, `src/immersion/` | Entity card; fire effect, sound, cue controller |
| `src/app/` | Entry point and styles |
| `tools/` | Vite plugin, `book:check`, sample sound generator (Node side) |
| `books/` | Book sources. `letters-in-the-forest` is the sample |
| `tests/unit`, `tests/e2e`, `tests/fixtures` | Vitest, Playwright, deliberately broken book |
| `src/{ai,editor,infrastructure,player,render,store,stories,sushiml,types,ui}`, `src/main.ts`, `src/core/*.ts`, `src/*.css`, `public/` | **Legacy** Studio. Do not import from the reader |

## First 10 minutes
1. Check `git status -sb`, `git branch -a`, `git log -5 --oneline`; do not overwrite uncommitted changes.
2. Read `docs/HANDOFF.md`, `docs/MVP-SPEC.md`, `docs/ARCHITECTURE.md`, `docs/ROADMAP.md`, `docs/PROGRESS.md`, `docs/DECISIONS.md`.
3. Read `src/core/model/book.ts`, `src/compiler/markdown.ts`, `src/reader/reader.ts`. Read the legacy code and `docs/legacy/SUSHIBOOK-STUDIO.md` only when working on migration or the Studio.
4. Run `npm ci`, `npm run typecheck`, `npm test`, `npm run build`, and `npm run test:e2e` for anything visible. Log exact output; do not claim passing if unexecuted.
5. Select the smallest unchecked task in `docs/PROGRESS.md`, read acceptance criteria, implement, test, and update the log.

## Non-negotiable product rules
- Continuous DOM text reading, not tap-to-advance scene navigation.
- Plain Markdown remains readable when all enhancements are disabled or missing.
- Content is separate from visual/audio effects and from reader state.
- No arbitrary JavaScript execution in book content.
- No story choice/branch/variable engine in the MVP; retain legacy code only for archive or safe migration.
- Readers control motion, audio, typography and ruby; reduced-motion and accessibility are first-class.
- Do not replace a Markdown manuscript with AI-authored prose without explicit author approval.
- Treat book packages and markup as untrusted input; sanitize HTML and restrict file/network access.
- Preserve Git history and existing legacy demos. Avoid force push, destructive reset and premature deletion.
- Distinguish **implemented / tested / proposed / deferred** in docs and summaries.
- Folia brand is provisional; core types and internal IDs should be brand-agnostic.

## Invariants the tests enforce
- For every block, DOM text minus `rt` and `[data-nontext]` equals `flowText(block)`. Reading positions depend on it; any new visible text that is not prose needs `data-nontext`.
- A failed enhancement or asset loses only the enhancement, never text, and produces a diagnostic.
- Opening a card or playing an effect leaves every block's geometry unchanged.
- The reader makes no external requests and runs under a strict CSP without inline scripts.

## Before each handoff
Update `docs/PROGRESS.md` (date, commit, worktree/branch, actual status, tests, blockers, next task) and relevant docs; reference PR/commit if available. A progress update is not a substitute for code, tests or review.

## Useful routes
- Product overview: [docs/PRODUCT.md](docs/PRODUCT.md)
- Scope & acceptance: [docs/MVP-SPEC.md](docs/MVP-SPEC.md)
- Architecture & legacy mapping: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- Markdown + enhancement syntax proposal: [docs/CONTENT-FORMAT.md](docs/CONTENT-FORMAT.md)
- Knowledge/ruby: [docs/KNOWLEDGE-AND-RUBY.md](docs/KNOWLEDGE-AND-RUBY.md)
- FX/components: [docs/IMMERSION-AND-COMPONENTS.md](docs/IMMERSION-AND-COMPONENTS.md)
- Tools, packaging, AI: [docs/AUTHORING-AND-DISTRIBUTION.md](docs/AUTHORING-AND-DISTRIBUTION.md)
- Roadmap: [docs/ROADMAP.md](docs/ROADMAP.md)
- Recorded status: [docs/PROGRESS.md](docs/PROGRESS.md)
- Architectural decisions: [docs/DECISIONS.md](docs/DECISIONS.md)
- How to write a book (Chinese, implemented syntax only): [docs/AUTHORING-GUIDE.md](docs/AUTHORING-GUIDE.md)
- Codex execution brief: [docs/MVP-CODEX-PROMPT.md](docs/MVP-CODEX-PROMPT.md)

## Working method
Use short, reviewable commits; update tests; prefer adding new v2 modules alongside old implementation until a working vertical slice exists. Any deviation from product scope should be proposed and documented before implementation. No autonomous branch merges.
