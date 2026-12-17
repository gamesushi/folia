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
| D-011 | `[text]{ref="..."}` syntax and fenced directives | Inline part implemented and tested (see D-019); directives still provisional | Needs AST/parser collision/escaping tests |
| D-012 | YAML manifest and entity YAML shape | Implemented as 0.1, still provisional (see D-018) | Freeze via Schema after implementation |
| D-013 | `.folia` ZIP package and `folia` CLI names | Deferred/provisional | Branding and compatibility concerns |
| D-014 | Existing Vite/TypeScript, DOM architecture; reuse legacy effects selectively | Accepted direction | Migration incremental, protect old work |
| D-015 | Full spoiler filtering, graph/timeline, audio mixer and auto-pinyin | Deferred | Beyond one vertical slice |
| D-016 | Legacy root plans are archive, not v2 completion evidence | Accepted | Avoid misleading remote developers |

## MVP implementation decisions (2026-12-16, `feat/reader-mvp`)

| ID | Decision | Alternatives considered | Reason | Files |
|---|---|---|---|---|
| D-017 | The reader takes over `index.html`, `npm run dev` and `npm run build`. The Studio keeps its source and moves to `studio.html` with its own config and `dist-studio/` | Separate route in one build; deleting the Studio | The deployable output contains only the reader; legacy work stays runnable | `index.html`, `studio.html`, `vite*.config.ts`, `package.json` |
| D-018 | Manifest `format` is `enhanced-book`, not `folia-book`; storage keys start with `reader:v1` | Keep the documented example | D-001 and the project brief require IDs that survive a rename | `compileBook.ts`, `storage.ts` |
| D-019 | Enhancement syntax is a micromark construct | Regex before or after parsing; an mdast text-node transform; `remark-directive` syntax | Escapes and code spans are already gone from mdast text, so a transform cannot tell `\[` from `[`; directive syntax differs from the agreed one | `enhancementSyntax.ts` |
| D-020 | Books are compiled at build time to JSON | Parse Markdown in the browser | Smaller reader, errors surface before deployment, assets limited to those referenced | `tools/book-plugin.ts` |
| D-021 | Block ID = hash of type and plain text, with quote and index recovery in the anchor | Ordinal IDs; author-written IDs; UUID mapping file | Ordinals break on insertion; the others burden authors. Covers annotation, insertion and editing without extra files | `blockId.ts`, `anchor.ts` |
| D-022 | Offsets are UTF-16 code units of canonical plain text | Code points; graphemes | Matches DOM `Range`; snapping avoids split surrogates | `anchor.ts`, `textPosition.ts` |
| D-023 | Raw HTML is displayed as text and reported; comments are dropped | Sanitise and allow a subset; drop silently | No sanitiser to maintain, no lost text | `markdown.ts` |
| D-024 | Assets must be local files in `assets/`; external images are refused | Allow `https` images | Works offline and leaks nothing about readers to third parties | `urlPolicy.ts` |
| D-025 | All chapters are rendered at once | Virtualised or lazily mounted chapters | Find-in-page, selection across chapters and simple anchors. Measured acceptable at 540,000 characters; see PROGRESS.md for limits | `renderBook.ts` |
| D-026 | Fire is drawn behind the text | Foreground overlay as sketched in IMMERSION | The word stays readable and selectable throughout | `fire.ts`, `reader.css` |
| D-027 | Sound is off by default. The first click on a word with sound offers to turn it on, once | On after first gesture; hidden in settings only | Explicit consent, still discoverable | `reader.ts`, `settings.ts` |
| D-028 | Names use a solid underline (专名号), triggers a dotted one (close to 着重号) | Buttons, chips, highlighted text | Native to Chinese typography, quiet during long reading | `reader.css` |
| D-029 | Theme on first visit: dark if the system is dark, otherwise the book's `defaultTheme` | Always the book's default | Avoids a bright page at night; a saved choice always wins | `reader.ts` |
| D-030 | Sample story, illustrations and sound were made for this repository | Public-domain or licensed material | No third-party rights to track | `books/letters-in-the-forest/LICENSES.md` |

### Conflicts found between documents
- HANDOFF and PROGRESS described PR #1 as open. It is merged (`28e813e`), so the default branch was used as the base.
- The manifest example used a branded format ID, against D-001. Resolved by D-018.
- IMMERSION placed transient effects in the foreground, while ARCHITECTURE allowed "above or behind". Resolved by D-026.

## Unresolved items (decision gate)
1. ~~Exact parser extension implementation and escaping~~ Resolved by D-019. The format is still not declared stable.
2. ~~Source-stable block IDs, offset units~~ Resolved by D-021 and D-022. Migration semantics for changed chapter IDs remain open.
3. ~~Sanitized raw HTML and URL policy~~ Resolved by D-023 and D-024.
4. Chapter lifecycle for very long books (see D-025). Storage adapter: `KeyValueStore` over `localStorage`.
5. ~~Whether sample sound is bundled and openly licensed~~ Resolved by D-030. A licence for the repository itself has not been chosen.
6. Brand/domain/trademark clearance (not assumed).
7. Official MIME/format IDs and CLI package naming (later).

Append future decisions with date, alternatives, reasons and affected files. Do not silently overturn accepted principles.
