# Immersion, audio and interactive components

## Goal
Make effects **optional punctuation** in a text-first reading experience, not a replacement for reading. A strong book must read normally with every enhancement off.

## Layer stack
1. Background: page/paper/texture.
2. Ambient: optional persistent rain/fog/light.
3. Content: semantic DOM prose, ruby, images and inline links.
4. Foreground effects: bounded Canvas/CSS transient particles; no reflow or pointer capture.
5. UI: controls, knowledge panels, progress.

## Effect taxonomy (long-term)
- **Inline:** one word or phrase.
- **Block:** one paragraph/illustration.
- **Region:** a passage of sustained ambient context.
- **Viewport:** rare full-screen transition with reduced-motion fallback.
Separate **Effect** (one-shot), **Ambient** (persistent), **Style** (CSS presentation), and **Transition** (state change).

## Event policy
Candidate events: chapter enter/exit; block visible/focus; span focus/click; region enter/exit; narration cue; reader pause. For future scroll-triggered behaviors propose mid-viewport focus zone and dwell threshold, cooldown, repeat policy and no fast-scroll replay, but calibrate with real reading tests. Not a contractual milliseconds value.

## MVP effect contract
**Implemented 2026-12-16** in `src/immersion/`. The canvas sits *behind* the prose (between layers 1 and 3), not in layer 4, so the word stays legible while it burns.

One `fire` inline cue, safe/short lifetime, only on intentional interaction initially, no layout shift, disabled by reader setting and prefers-reduced-motion. Reuse legacy particle ideas only if they can be isolated from Canvas glyph renderer.

## MVP audio contract
One optional sound can be triggered after explicit user gesture and audio enable, with mute and reasonable level. No autoplay, no infinite loop, no third-party streaming requirement. Future bus architecture: master/music/ambient/SFX/voice, crossfade and ducking.

## Future preset samples
Fire, lightning, snow, rain, mist, magic dust, ember, ghost, glow, fade, typewriter. External presets are validated data (source, duration, density, trigger, fallback), not arbitrary executable code.

## Component system (deferred beyond MVP)
Registry with `validate`, `mount`, `pause`, `resume`, `destroy`; types image/gallery, relationship, audio/video, timeline/map, comparison, quiz, 3D and simulations. Always include a static text/image fallback, lazy activation, resource limits and explicit capability boundaries. Future 3rd-party components must run in a sandbox, never with unrestricted access to reader storage.

## Performance and accessibility
Do not render main body as glyph particles. No permanent 60fps loop for inactive effects. Use lazy assets, pause when tab/backgrounded, support keyboard activation, preserve text selection and avoid flashes, motion overload or sudden sound. Track screen-reader behavior for card and ruby toggles.
