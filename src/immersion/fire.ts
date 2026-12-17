/**
 * 火焰：围绕一段文字的一次性粒子动画。
 *
 * 画布绝对定位在正文之下、页面背景之上，不参与排版、不接收指针事件，
 * 因此既不会推动文字，也不会挡住文字或选区。播放结束、被取消时都会移除画布并停止循环。
 *
 * 与旧版 Particle / EffectLibrary 的关系：沿用“围绕锚点的有界偏移、随时间噪声摇曳”的思路，
 * 但不依赖 p5，也不移动文字本身。
 */

export interface RunningEffect {
  /** 动画自然结束或被停止后 resolve */
  finished: Promise<void>;
  stop(): void;
}

const DURATION = 1500;
/** 停止产生新粒子的时刻，余下时间让已有粒子燃尽 */
const EMIT_UNTIL = 950;
const MARGIN = { top: 110, right: 40, bottom: 16, left: 40 };
const MAX_PARTICLES = 220;
const MAX_PIXEL_RATIO = 2;

interface Flame {
  x: number;
  y: number;
  drift: number;
  rise: number;
  size: number;
  phase: number;
  age: number;
  life: number;
}

/** 由内焰到外焰：[寿命比例, 颜色] */
const RAMPS = {
  /** 深色纸面上叠加发光 */
  glow: ['255,226,150', '255,170,64', '236,96,34', '150,40,24'],
  /** 浅色纸面上使用更沉的颜色，否则会被底色冲淡 */
  ink: ['255,190,70', '244,128,32', '214,66,20', '140,36,20'],
} as const;

export function playFire(target: HTMLElement, layer: HTMLElement): RunningEffect {
  const rects = [...target.getClientRects()].filter((r) => r.width > 0 && r.height > 0);
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  if (rects.length === 0 || !context) return { finished: Promise.resolve(), stop: () => {} };

  const origin = layer.getBoundingClientRect();
  const left = Math.min(...rects.map((r) => r.left)) - MARGIN.left;
  const top = Math.min(...rects.map((r) => r.top)) - MARGIN.top;
  const width = Math.max(...rects.map((r) => r.right)) + MARGIN.right - left;
  const height = Math.max(...rects.map((r) => r.bottom)) + MARGIN.bottom - top;
  const ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);

  canvas.className = 'effect-canvas';
  canvas.width = Math.ceil(width * ratio);
  canvas.height = Math.ceil(height * ratio);
  canvas.style.cssText =
    `left:${left - origin.left}px;top:${top - origin.top}px;width:${width}px;height:${height}px`;
  layer.append(canvas);

  const dark = getComputedStyle(document.documentElement).colorScheme === 'dark';
  const sprites = (dark ? RAMPS.glow : RAMPS.ink).map(createSprite);
  const totalWidth = rects.reduce((sum, r) => sum + r.width, 0);
  // 每毫秒粒子数，随文字宽度增加但有上限
  const emitRate = Math.min(0.34, 0.1 + totalWidth / 700);
  const flames: Flame[] = [];

  let frame = 0;
  let elapsed = 0;
  let previous: number | null = null;
  let pending = 0;
  let settle: () => void = () => {};
  const finished = new Promise<void>((resolve) => (settle = resolve));

  const emit = (): void => {
    // 按宽度加权选一行，跨行文字的每一行都会燃烧
    let pick = Math.random() * totalWidth;
    const rect = rects.find((r) => (pick -= r.width) <= 0) ?? rects[rects.length - 1];
    // 越靠近中间，火苗越高、越大，整体收成焰形
    const across = Math.random();
    const centre = 1 - Math.abs(across - 0.5) * 2;
    flames.push({
      x: rect.left - left + across * rect.width,
      y: rect.top - top + rect.height * (0.6 + Math.random() * 0.3),
      drift: (0.5 - across) * 0.02 + (Math.random() - 0.5) * 0.01,
      rise: 0.04 + Math.random() * (0.035 + centre * 0.045),
      size: rect.height * (0.45 + Math.random() * 0.3 + centre * 0.2),
      phase: Math.random() * Math.PI * 2,
      age: 0,
      life: 360 + Math.random() * 260 + centre * 240,
    });
  };

  const draw = (now: number): void => {
    const delta = previous === null ? 16 : Math.min(48, now - previous);
    previous = now;
    elapsed += delta;

    if (elapsed < EMIT_UNTIL) {
      pending += delta * emitRate * Math.min(1, elapsed / 180);
      for (; pending >= 1; pending--) if (flames.length < MAX_PARTICLES) emit();
    }

    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);
    context.globalCompositeOperation = dark ? 'lighter' : 'source-over';
    for (let i = flames.length - 1; i >= 0; i--) {
      const flame = flames[i];
      flame.age += delta;
      const t = flame.age / flame.life;
      if (t >= 1) {
        flames.splice(i, 1);
        continue;
      }
      flame.y -= flame.rise * delta * (0.7 + t);
      flame.x += flame.drift * delta + Math.sin(flame.age * 0.012 + flame.phase) * 0.35;
      const size = flame.size * (1 - t * 0.8);
      const tall = size * (1.5 + t * 0.9);
      context.globalAlpha = (dark ? 0.15 : 0.36) * Math.min(1, t * 8) * (1 - t) ** 0.6;
      context.drawImage(
        sprites[Math.min(sprites.length - 1, Math.floor(t * 1.15 * sprites.length))],
        flame.x - size / 2,
        flame.y - tall * 0.6,
        size,
        tall
      );
    }

    if (elapsed >= DURATION || (elapsed >= EMIT_UNTIL && flames.length === 0)) stop();
    else frame = requestAnimationFrame(draw);
  };

  const stop = (): void => {
    cancelAnimationFrame(frame);
    canvas.remove();
    canvas.width = 0;
    settle();
  };

  frame = requestAnimationFrame(draw);
  return { finished, stop };
}

function createSprite(rgb: string): HTMLCanvasElement {
  const size = 64;
  const sprite = document.createElement('canvas');
  sprite.width = sprite.height = size;
  const context = sprite.getContext('2d')!;
  const gradient = context.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, `rgba(${rgb},1)`);
  gradient.addColorStop(0.4, `rgba(${rgb},.55)`);
  gradient.addColorStop(1, `rgba(${rgb},0)`);
  context.fillStyle = gradient;
  context.fillRect(0, 0, size, size);
  return sprite;
}
