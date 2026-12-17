/**
 * 短音效。
 *
 * - 只在读者点击后由 play() 触发；不预加载、不自动播放、不循环。
 * - 文件缺失、格式不支持、浏览器拦截时静默放弃，绝不向阅读界面抛错。
 */
export class SoundPlayer {
  private readonly resolve: (soundId: string) => string | null;
  private readonly cache = new Map<string, HTMLAudioElement>();
  private current: HTMLAudioElement | null = null;

  constructor(resolve: (soundId: string) => string | null) {
    this.resolve = resolve;
  }

  /** 返回是否真正开始播放 */
  async play(soundId: string, volume: number): Promise<boolean> {
    const audio = this.load(soundId);
    if (!audio || volume <= 0) return false;
    this.stop();
    this.current = audio;
    audio.volume = Math.min(1, volume);
    try {
      audio.currentTime = 0;
      await audio.play();
      return true;
    } catch (error) {
      console.debug('音效未播放', soundId, error);
      return false;
    }
  }

  setVolume(volume: number): void {
    if (this.current) this.current.volume = Math.min(1, Math.max(0, volume));
  }

  stop(): void {
    this.current?.pause();
    this.current = null;
  }

  destroy(): void {
    this.stop();
    for (const audio of this.cache.values()) audio.removeAttribute('src');
    this.cache.clear();
  }

  private load(soundId: string): HTMLAudioElement | null {
    const cached = this.cache.get(soundId);
    if (cached) return cached;
    const url = this.resolve(soundId);
    if (!url) return null;
    const audio = new Audio(url);
    this.cache.set(soundId, audio);
    return audio;
  }
}
