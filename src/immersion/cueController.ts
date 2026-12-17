import type { Cue, EffectName } from '../core/model/book';
import { playFire, type RunningEffect } from './fire';
import { SoundPlayer } from './soundPlayer';

const EFFECTS: Record<EffectName, (target: HTMLElement, layer: HTMLElement) => RunningEffect> = {
  fire: playFire,
};

export interface CueSettings {
  effects: boolean;
  sound: boolean;
  volume: number;
}

const MAX_CONCURRENT = 3;
const STATIC_HIGHLIGHT_MS = 1200;

/**
 * 管理一次性视听提示的播放、开关与清理。
 *
 * 读者的特效开关与系统的“减少动态效果”都优先于作者意图：
 * 后者生效时以短暂的静态变色代替粒子动画。
 */
export class CueController {
  private readonly layer: HTMLElement;
  private readonly sounds: SoundPlayer;
  private readonly running = new Map<HTMLElement, RunningEffect>();
  private readonly reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  private settings: CueSettings;

  constructor(layer: HTMLElement, settings: CueSettings, resolveSound: (id: string) => string | null) {
    this.layer = layer;
    this.settings = settings;
    this.sounds = new SoundPlayer(resolveSound);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    this.reducedMotion.addEventListener('change', this.stop);
  }

  update(settings: CueSettings): void {
    this.settings = settings;
    if (!settings.effects) this.stopEffects();
    if (!settings.sound) this.sounds.stop();
    this.sounds.setVolume(settings.volume);
  }

  /** 当前设置下点击是否会有任何反应；没有反应的文字不应显示为可点击 */
  isActive(cue: Cue): boolean {
    return (!!cue.effect && this.settings.effects) || (!!cue.soundId && this.settings.sound);
  }

  trigger(target: HTMLElement, cue: Cue): void {
    if (cue.effect && this.settings.effects) this.playEffect(target, cue.effect);
    if (cue.soundId && this.settings.sound) void this.sounds.play(cue.soundId, this.settings.volume);
  }

  readonly stop = (): void => {
    this.stopEffects();
    this.sounds.stop();
  };

  destroy(): void {
    this.stop();
    this.sounds.destroy();
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.reducedMotion.removeEventListener('change', this.stop);
  }

  private playEffect(target: HTMLElement, name: EffectName): void {
    if (this.running.has(target)) return;
    const oldest = this.running.values().next().value;
    if (this.running.size >= MAX_CONCURRENT) oldest?.stop();

    const effect = this.reducedMotion.matches ? highlight() : EFFECTS[name](target, this.layer);
    this.running.set(target, effect);
    target.dataset.playing = this.reducedMotion.matches ? 'static' : name;
    void effect.finished.then(() => {
      if (this.running.get(target) !== effect) return;
      this.running.delete(target);
      delete target.dataset.playing;
    });
  }

  private stopEffects(): void {
    for (const [target, effect] of this.running) {
      this.running.delete(target);
      delete target.dataset.playing;
      effect.stop();
    }
  }

  private readonly onVisibilityChange = (): void => {
    if (document.hidden) this.stop();
  };
}

function highlight(): RunningEffect {
  let settle: () => void = () => {};
  const finished = new Promise<void>((resolve) => (settle = resolve));
  const timer = window.setTimeout(settle, STATIC_HIGHLIGHT_MS);
  return {
    finished,
    stop: () => {
      window.clearTimeout(timer);
      settle();
    },
  };
}
