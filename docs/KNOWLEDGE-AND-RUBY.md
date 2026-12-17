# Knowledge graph and assisted reading

## Knowledge model (MVP vertical slice)
MVP entity kinds: `character`, `location`, `item`; future types: organization, event, concept, ability, creature, work, document, custom.

Suggested entity:
~~~yaml
id: character/linyao
type: character
name: 林遥
aliases: [小遥]
summary: 故事中的一位旅行者。
portrait: assets/images/linyao.webp
facts:
  - label: 差事
    value: 送信
relations:
  - target: location/forest
    label: 曾经到过
~~~
**Implemented 2026-12-16** with `label` (text shown to readers) instead of the earlier `type` proposal; typed edges can be added beside it when the graph exists. `facts` was added for the card's short details.

At build time validate IDs, references, paths and aliases. If image or entity metadata is missing, preserve inline text and show an accessible fallback. MVP card: display name, short description, image if licensed and available, related names, close action; clicking must not lose reading location. Desktop panel or popover, mobile bottom sheet/dialog with focus management.

## Later entity features
Reverse index of mentions; directed relation graph (typed edges, not inferred co-occurrence); progress-sensitive facts/relations, encyclopedia, timeline and search. The reading position alone is **not** a trustworthy proof of having read prior material. Default reveal policy should avoid spoilers. Avoid exposing hidden facts through search, images, aliases or graph edges. At MVP, do not claim full spoiler protection: use an original story without hidden revelations.

## Ruby / Chinese pinyin
MVP: manually authored annotation and clear reader toggle, using native HTML `ruby`/`rt` and CSS. Keep base text contiguous for copy/search and preserve layout on toggling as much as possible. Provide CJK mixed-text and wrapping tests.

~~~markdown
[凤凰]{ruby="fèng huáng"}
[魔法]{ruby="mó fǎ"}
~~~
**Implemented 2026-12-16:** readings are stored as `[{base,annotation}]` runs. Syllable count equal to the Han character count maps one to one; a single reading covers the whole word; any other count covers the whole word and warns. Auto-generate pinyin later using a tested library, but polyphones, segmentation and tone sandhi need contextual and editorial correction. Japanese furigana/zhuyin/IPA are future modes on the same data model.

## Children's reading
Reader preset: larger type, generous spacing, simpler UI, pinyin on, calm effects, clear pronunciation controls later. No compulsory quiz gating, no invasive tracking, no loud surprises. Vocabulary mastery and synchronized narration are deferred.
