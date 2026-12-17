# Product vision — Folia (working title)

## One sentence
Folia is an **AI-native enhanced reading engine**: a great continuous-reading ebook first, extended by optional visuals, audio, entity knowledge and reading assistance.

**Tagline candidate:** Beyond the Printed Page.

## Four experiences
1. **Continuous Reading:** semantic HTML text, chapters, typography, progress, bookmarks, search and navigation.
2. **Immersive Reading:** restrained effects, ambient visuals, music, SFX, optional focus-based cues.
3. **Connected Reading:** characters, places, items, events, concepts, backlinks, cards, relationships and spoiler gating.
4. **Assisted Reading:** Chinese pinyin, Japanese furigana later, child-friendly reading, pronunciation and vocabulary.

The central invariant: **when effects, audio, annotations and interactive widgets are off, the book is still excellent and complete.**

## Target use cases
- Fantasy fiction: inline spell effect and sound; character cards.
- Historical nonfiction: people, events, maps, timelines, citations and encyclopedic links.
- Children's stories: pinyin/ruby toggles, simple definitions, calmer presentation and later read-aloud.
- Learning/world-building: diagrams, exploration, references; never mandatory for linear reading.

## Product architecture
- **Engine:** shared parsing, reading, knowledge, assistance, immersion and component layers.
- **Reader:** standalone website first; personal library/native apps later.
- **Studio:** source editor and real preview first; visual authoring and AI review later.
- **CLI:** inspect, validate, build and export; AI agents can use same deterministic pipeline.
- **Format:** Markdown-based authoring, compiled book model, portable package planned. Brand and file format IDs must be independently versioned.

## Things explicitly *not* in MVP
Branching story runtime, conditional narrative variables, random text variants, arbitrary JS in books, full WYSIWYG, AI generation platform, social feed, shop/payment, native apps, cloud sync, 3D simulations and third-party plugin marketplace.

## Long-term differentiation
The intersection of a serious reader, structured knowledge layer, optional cinematic presentation, multilingual assistance and an open authoring pipeline. Do not prioritize impressive demo effects over reliable text reading.
