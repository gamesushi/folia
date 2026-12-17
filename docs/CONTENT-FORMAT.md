# Folia authoring format (NOT frozen)

**Implementation status (2026-12-16):** manifest, chapters, entities and the inline syntax below work as described in [AUTHORING-GUIDE.md](AUTHORING-GUIDE.md), which is the reference for what is implemented. This document keeps the design rationale and what is still proposed. The format may change until it is declared stable.

## Separation of concerns
1. **Project source**: editable `book.yaml`, `chapters/*.md`, `entities/*.yaml`, `assets/`.
2. **Compiled model**: normalized typed content model and indexes.
3. **Distribution**: MVP static site; portable `.folia` container is a later proposal.
Folia is a temporary brand. Do not bake it into permanent data identifiers.

## Proposed project
~~~
book.yaml
chapters/
  001.md
  002.md
  003.md
entities/
  characters/harry.yaml
assets/
  images/
  audio/
themes/
~~~
Manifest example (field names subject to schema test):
~~~yaml
format: enhanced-book
formatVersion: "0.1"
book:
  id: example.original-fantasy
  version: 0.1.0
  title: 林间来信
  author: Example Author
  language: zh-CN
reading:
  defaultMode: continuous
  defaultTheme: parchment
chapters:
  - id: chapter-001
    title: 第一章
    source: chapters/001.md
  - id: chapter-002
    title: 第二章
    source: chapters/002.md
~~~

## Content levels
- **Level 0:** plain valid CommonMark/selected GFM features.
- **Level 1:** inline knowledge links and ruby annotations.
- **Level 2:** static style/theme, images, note metadata.
- **Level 3:** optional FX/audio and ambient regions.
- **Level 4:** larger interactive components (deferred).

### Inline syntax (implemented)
~~~markdown
[林遥]{ref="character/linyao"}举起灯。
[凤凰]{ruby="fèng huáng"}
[点燃]{fx="fire" sound="spell_cast" trigger="click"}
[古堡](https://example.org) 是普通 Markdown 超链接。
~~~
`[display]{key="value"}` is **enhancement syntax**, not standard Markdown. It is implemented as a micromark construct, so escapes, code spans, nested emphasis and links are resolved by the same tokenizer as the rest of Markdown.

| Rule | Behaviour |
|---|---|
| Opening | `]` immediately followed by `{`, then optional spaces and an ASCII letter. Anything else is ordinary Markdown |
| Extent | Closes at the first `}` outside quotes, on the same line. Unclosed: literal text plus a warning |
| Attributes | `key="value"` or `key='value'`, separated by spaces. Anything else: enhancement dropped, text kept, warning |
| Known keys | `ref`, `ruby`, `fx`, `sound`, `trigger` (only `click`). Unknown keys are ignored with a warning |
| Combination | `ref` + `ruby`, `fx` + `sound`, `fx` + `ruby` are valid. `ref` wins over `fx` / `sound` |
| Nesting | Clickable text cannot contain, or sit inside, other clickable text or links. Ruby can appear anywhere |
| Precedence | `[a](b)` and `[a][b]` are links as usual. `[a]{…}` is an enhancement even if a definition `[a]: …` exists |

### Block directive proposal (post-MVP)
~~~markdown
:::ambient preset="forest"
夜晚的森林仍很安静。
:::

:::component type="timeline" ref="timeline/1789"
可阅读的静态事件列表。
:::
~~~
Inside text of a component is the accessibility and failure fallback. Structured effects/components should be declarative, not scripts.

## Parser rules
- Use a markdown AST pipeline (unified/remark/micromark are candidates), with source maps and explicit extension syntax; no global regex-based HTML injection.
- Unsupported attrs cause diagnostics, missing refs preserve display text.
- Strictly no inline evaluation, JS expressions, choices, game variables, story conditionals.
- Store canonical plain text separate from annotations for integrity checks.
- Never silently turn a malformed enhancement into executable markup.
- Semantic links keep correct behavior and URL safety.
- Book/format/parser versions are independent; plan migrations before changing persisted ID meanings.

## Anchors and IDs
Stable book/chapter/block IDs, not page numbers, must back bookmarks and knowledge backlinks. Prefer IDs authored or persisted in a mapping; hashing whole paragraph content alone changes on typo fix. Define `offset` units and Unicode behavior with tests. Reader settings/progress live outside book files.

## Differences from plain CommonMark
- Emphasis next to CJK punctuation closes as a Chinese author expects (`**“明火。”**然后`).
- A line break in the source between two CJK characters adds no space.
- GFM strikethrough is on. Tables, footnotes, task lists and bare-URL links are off; the last swallows following Chinese text.

## Next decisions
Author-assigned block IDs, block directives (`:::`), a published JSON Schema, and a migration policy are needed before calling the format stable.
