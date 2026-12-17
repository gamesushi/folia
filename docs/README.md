# Folia v2 design documentation

**Status:** product specification plus an implemented reader MVP; see [PROGRESS.md](PROGRESS.md) for what is verified. **Updated:** 2026-12-16.  
**Temporary name:** Folia (may change for trademark/domain reasons).  
**Repository:** https://github.com/gamesushi/folia

## Read in this order
1. [HANDOFF.md](HANDOFF.md) — fastest onboarding for remote developers and agents.
2. [PROGRESS.md](PROGRESS.md) — what is verified, planned and currently blocked.
3. [MVP-SPEC.md](MVP-SPEC.md) — minimum shippable experience, exclusions and acceptance.
4. [ARCHITECTURE.md](ARCHITECTURE.md) — implementation plan, existing modules and migration.
5. [CONTENT-FORMAT.md](CONTENT-FORMAT.md) — book manifest and proposed syntax.
6. [KNOWLEDGE-AND-RUBY.md](KNOWLEDGE-AND-RUBY.md) — entity cards, spoiler rules and Chinese pinyin.
7. [IMMERSION-AND-COMPONENTS.md](IMMERSION-AND-COMPONENTS.md) — effect/audio scope and interactive components.
8. [AUTHORING-AND-DISTRIBUTION.md](AUTHORING-AND-DISTRIBUTION.md) — AI-native Studio, CLI, packaging and exports.
9. [ROADMAP.md](ROADMAP.md) — full staged path and exit gates.
10. [DECISIONS.md](DECISIONS.md) — binding choices vs unresolved proposals.
11. [MVP-CODEX-PROMPT.md](MVP-CODEX-PROMPT.md) — the original implementation brief (historical once the MVP is accepted).
12. [AUTHORING-GUIDE.md](AUTHORING-GUIDE.md) — 写书指南: how to write and check a book, implemented syntax only.

## Relationship to older documents
Root-level `SushiBook-语法评审.md`, `SushiBook-三层重构计划书.md`, and `SushiBook-项目评审与路线图.md` are **historical records of the legacy scene-based engine**. Their old Phase 1–6 completion statements **do not signify completion of the Folia v2 roadmap**. The legacy README was moved unchanged to [legacy/SUSHIBOOK-STUDIO.md](legacy/SUSHIBOOK-STUDIO.md). Do not rewrite history.

## Document statuses
- **Decided:** product direction and MVP scope.
- **Proposed:** examples of FoliaML attributes, JSON/YAML schemas, `.folia` package/extension and runtime API signatures. Validate before freezing.
- **Verified code:** only entries explicitly tied to repository inspection or actual test output in PROGRESS.md.
