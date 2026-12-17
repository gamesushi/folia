# AI-native authoring, Studio and distribution

## Authoring direction
Author's editable source and a deterministic compiler/validator are primary. Studio (CodeMirror source + preview), CLI and external AI agents are **different frontends to the same project**, not different content formats. Do not build authoring around a proprietary AI chat widget.

## Long-term processing pipeline
Import Markdown/TXT/EPUB -> detect book structure -> extract entities -> annotate in separate approved changes -> suggest effects/illustrations -> validate -> human review -> build -> distribute. No automatic rewriting of source body; retain original imported manuscript, compare stripped text and report unexpected modifications. AI outputs must carry evidence/reference and reveal safeguards. Project must remain readable offline without LLM access.

## MVP authoring
Hand-authored `book.yaml`, `chapters/*.md`, `entities/*.yaml` + local static build. It is enough to have a source-edit workflow via files/IDE. Full Studio/WYSIWYG is NOT an MVP blocker. Legacy CodeMirror can be reused in a later phase.

## Proposed CLI (only implement when scoped)
Only validation exists today: `npm run book:check` (add `--json` for machine-readable diagnostics, `--strict` to fail on warnings). The commands below are proposals.

~~~sh
folia init
folia import
folia inspect
folia validate --format json
folia preview
folia build
folia export --format web
~~~
Stable parse/diagnostic outputs are valuable for Codex or other remote agents. Do not mark commands available before they actually exist.

## Distribution
- **MVP:** built static site, relative assets, no server/backend, deployable to GitHub Pages/Cloudflare/Vercel.
- **Next:** offline PWA and reusable reader app; optional self-contained HTML for small books.
- **Future:** a documented ZIP-based `.folia` package, content manifest, complete/offline and hybrid resources; EPUB downgrade paths (static graph, flattened FX), native wrappers, online library, marketplace.
- `.folia`, FoliaML and brand names are provisional. Format version, publication ID and schema version must not derive from mutable branding.
- Ebook contents are untrusted: content sanitization, ZIP limits/path validation, restricted asset URLs, clear font/music/image licenses.
- Book material is separate from user state (progress, bookmarks, annotations, vocabulary); avoid invalidating personal reading data on package update.

## Example future export matrix
Web: full tested runtime; EPUB: retain text/ruby/images, static fallback for rich components; Markdown: plain body; PDF: print-optimized layout. Cross-format feature equivalence must never be assumed without actual test evidence.

## Operational guardrail
No GitHub write should be made by automated agents directly to active release branches without reviewing repository state and update instructions. Prefer small feature branches and PRs. Keep docs/PROGRESS.md synchronized with actual merged functionality.
