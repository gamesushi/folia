# Folia — AI / Remote Developer Entry Point

> **Read this before editing code.** Folia is a **provisional working name** for the former SushiBook project. The repository is `gamesushi/folia`; do not rename it, change package IDs, the extension, or domain automatically.

## Current truth (2026-12-17)
- **Product direction:** continuous-reading-first, AI-native enhanced ebook engine.
- **Repository implementation:** still the legacy SushiBook scene/choice-driven Canvas particle experience, with CodeMirror editor and standalone HTML export. A Folia v2 continuous DOM reader is **NOT verified implemented**.
- **Documentation:** `docs/README.md` is the entry point; `docs/PROGRESS.md` records verified work and next steps.
- **No claims about runtime tests in this documentation commit.** Read actual code and run checks locally before changing status.

## First 10 minutes
1. Check `git status -sb`, `git branch -a`, `git log -5 --oneline`; do not overwrite uncommitted changes.
2. Read `docs/HANDOFF.md`, `docs/MVP-SPEC.md`, `docs/ARCHITECTURE.md`, `docs/ROADMAP.md`, `docs/PROGRESS.md`, `docs/DECISIONS.md`.
3. Read legacy `README.md`, `src/main.ts`, `src/player/playerMain.ts`, `src/sushiml/parser.ts`, `src/sushiml/bridge.ts`, `src/core/LayoutEngine.ts`, `src/render/Renderer.ts`.
4. Check `package.json`, `npm test`, `npm run typecheck`, `npm run build` in an available local environment. Log exact output; do not claim passing if unexecuted.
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
- Codex execution brief: [docs/MVP-CODEX-PROMPT.md](docs/MVP-CODEX-PROMPT.md)

## Working method
Use short, reviewable commits; update tests; prefer adding new v2 modules alongside old implementation until a working vertical slice exists. Any deviation from product scope should be proposed and documented before implementation. No autonomous branch merges.
