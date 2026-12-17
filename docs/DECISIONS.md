# Architecture Decision Log (ADL)

Status terms: **Accepted** = agreed product direction; **Provisional** = subject to implementation/validation; **Deferred** = intentionally out of MVP.

| ID | Decision | Status | Rationale / consequence |
|---|---|---|---|
| D-001 | Product temporarily named Folia; preserve repo URL `gamesushi/folia` | Accepted (name provisional) | Domain/trademark may force rename; brand separate from IDs |
| D-002 | Default reading is continuous, not scene-by-scene | Accepted | Reading-first product |
| D-003 | No branching, JS conditions, story variables or random variants in MVP | Accepted | Avoid VN engine and complexity |
| D-004 | Markdown is authoring baseline, enhancements additive | Accepted | Readability and AI-editability |
| D-005 | Main prose rendered as semantic DOM, Canvas only overlay | Accepted | Native selection, wrapping, accessibility |
| D-006 | Entity references and cards are part of MVP | Accepted | Demonstrates connected reading |
| D-007 | Chinese Ruby/pinyin is part of MVP, manually supplied annotations first | Accepted | Children/assisted-reading differentiator |
| D-008 | One fire FX demo, optional SFX with explicit consent | Accepted | Show immersion without scope explosion |
| D-009 | Static hosted web experience first, no backend or native apps | Accepted | Ship quickly |
| D-010 | Unified Book/Chapter/Block/Inline/Anchor model | Accepted concept; schema provisional | All engines share location and content |
| D-011 | `[text]{ref="..."}` syntax and fenced directives | Provisional | Needs AST/parser collision/escaping tests |
| D-012 | YAML manifest and entity YAML shape | Provisional | Freeze via Schema after implementation |
| D-013 | `.folia` ZIP package and `folia` CLI names | Deferred/provisional | Branding and compatibility concerns |
| D-014 | Existing Vite/TypeScript, DOM architecture; reuse legacy effects selectively | Accepted direction | Migration incremental, protect old work |
| D-015 | Full spoiler filtering, graph/timeline, audio mixer and auto-pinyin | Deferred | Beyond one vertical slice |
| D-016 | Legacy root plans are archive, not v2 completion evidence | Accepted | Avoid misleading remote developers |

## Unresolved items (decision gate)
1. Exact parser extension implementation and escaping; do not declare FoliaML stable without tests.
2. Source-stable block IDs, offset units and migration semantics.
3. Sanitized raw HTML and URL policy.
4. Client storage adapter selection and lifecycle for chapters.
5. Whether sample sound is bundled and openly licensed; silent fallback required.
6. Brand/domain/trademark clearance (not assumed).
7. Official MIME/format IDs and CLI package naming (later).

Append future decisions with date, alternatives, reasons and affected files. Do not silently overturn accepted principles.
