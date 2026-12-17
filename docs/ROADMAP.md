# Folia v2 staged roadmap

**This is a plan, not evidence of delivery.** Stages 0 and A–C are implemented on `feat/reader-mvp` (2026-12-16) and await owner review; D onwards have not started. Use [PROGRESS.md](PROGRESS.md) as the status ledger, not the historical SushiBook phase logs.

## Milestones
| Stage | Definition of done | MVP? |
|---|---|---|
| 0. Audit + safety | Inspect old runtime, preserve history, tests baseline, write architecture/agent docs | Yes |
| A. Continuous DOM reader | Manuscript model, Markdown, chapters, TOC, settings, position, bookmarks and static build | Yes |
| B. Enhanced vertical slice | Entity cards, manual ruby toggle, one fire cue and opt-in sound, graceful fallback | Yes |
| C. Hardening + ship | Accessibility/mobile, validation, unit/e2e tests, deploy verification, reproducible instructions | Yes |
| D. FoliaML full grammar | More directives, robust parser, JSON Schema, stable externalized effects | Later |
| E. Knowledge system | Alias resolution, backlinks, graph, spoiler gates, encyclopedia/timeline | Later |
| F. Immersion engine | Focus scheduler, ambient regions, audio buses, more effect presets | Later |
| G. Reader and content tools | Auto-pinyin, child modes, image/map/timeline/gallery components | Later |
| H. Studio / AI workflow | Visual review queue, CLI, import, AI annotation, content verification | Later |
| I. Open package/distribution | `.folia`, HTML single-file, EPUB, PWA, native and store | Later |

## Recommended dependency order
- Reader foundation before any particle animation.
- Markdown AST and source-location model before inline extension syntax.
- Entity registry before cards and graph; reader position before progress-based reveal.
- Static deploy before specialized packaging.
- Source + schema + validation before automated AI editing.

## One feature PR at a time
- PR-A1: Book loader, Markdown AST and semantic HTML renderer.
- PR-A2: continuous chapter TOC, reading preferences, scroll restoration/bookmarks.
- PR-B1: approved inline attribute syntax and tiny entity registry/card.
- PR-B2: manual Chinese ruby toggle + bounded fire cue + opt-in sound.
- PR-C1: diagnostics, accessibility, browser tests, build verification.
These boundaries are suggestions; a working development branch may combine steps with rationale.

## Release gates
- **MVP 0.1:** all [MVP-SPEC.md](MVP-SPEC.md) M01–M14 accepted.
- **Alpha:** additional themes, citations, refinement and bug fixes.
- **Beta:** stable format, knowledge indexing, basic Studio and CLI.
- **Stable 2.0:** thoroughly tested platform and docs.
Do not use version labels to imply capabilities which haven't shipped.

## Deferred, not forgotten
Children's automatic pinyin, TTS sync, maps/timeline, spoiler-safe full graph, EPUB/ZIP book package, native apps, AI Director, local library/cloud sync, interactive quizzes, reusable theme/effect marketplace and optional narrative plugins.

## Owner/agent progress rule
Before ending a task: update PROGRESS.md with exact commands/results, commit and PR, completion status and unresolved blockers. If a feature is partially built, mark it **In Progress** or **Unverified**, never Done.
