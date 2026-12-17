# Folia authoring format (proposed; NOT frozen)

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
format: folia-book
formatVersion: 0.1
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

### Inline proposal
~~~markdown
[林遥]{ref="character/linyao"}举起灯。
[凤凰]{ruby="fèng huáng"}
[点燃]{fx="fire" sound="spell_cast" trigger="click"}
[古堡](https://example.org) 是普通 Markdown 超链接。
~~~
`[display]{key="value"}` is **enhancement syntax**, not standard Markdown. Its grammar must explicitly distinguish `[text](url)`, escaped punctuation, code spans, nested emphasis, bracket characters, multiline content. MVP can support a deliberately small subset with diagnostics, rather than claiming full grammar.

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

## Next decisions
Precisely choose parser extension grammar, unknown-attribute behavior, raw HTML policy, and UUID/anchor migration before calling the format stable.
