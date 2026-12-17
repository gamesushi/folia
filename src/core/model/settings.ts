import { THEME_NAMES, type ThemeName } from './book';

/** 读者偏好。与书籍内容、阅读进度分开存储。 */
export interface ReadingSettings {
  theme: ThemeName;
  /** 正文字号，px */
  fontSize: number;
  /** 行距，正文字号的倍数 */
  lineHeight: number;
  /** 版心宽度，以正文字宽（em）计，约等于每行汉字数 */
  measure: number;
  /** 显示作者标注的注音 */
  ruby: boolean;
  /** 播放视觉特效 */
  effects: boolean;
  /** 播放音效；默认关闭，必须由读者主动开启 */
  sound: boolean;
  /** 音效音量，0–1 */
  volume: number;
  /** 纯文本模式：不渲染任何增强 */
  plain: boolean;
}

export const SETTING_RANGES = {
  fontSize: { min: 15, max: 30, step: 1 },
  lineHeight: { min: 1.6, max: 2.6, step: 0.1 },
  measure: { min: 24, max: 48, step: 2 },
  volume: { min: 0, max: 1, step: 0.05 },
} as const;

export const DEFAULT_SETTINGS: Readonly<ReadingSettings> = {
  theme: 'light',
  fontSize: 19,
  lineHeight: 2,
  measure: 34,
  ruby: true,
  effects: true,
  sound: false,
  volume: 0.4,
  plain: false,
};

/** 把来自存储的未知数据收敛为合法设置；逐字段回退，不因一项损坏丢掉其余偏好。 */
export function normalizeSettings(
  value: unknown,
  fallback: Readonly<ReadingSettings> = DEFAULT_SETTINGS
): ReadingSettings {
  const v = (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>;
  const num = (key: keyof typeof SETTING_RANGES): number => {
    const raw = v[key];
    if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback[key];
    const { min, max } = SETTING_RANGES[key];
    return Math.round(Math.min(max, Math.max(min, raw)) * 100) / 100;
  };
  const bool = (key: 'ruby' | 'effects' | 'sound' | 'plain'): boolean =>
    typeof v[key] === 'boolean' ? v[key] : fallback[key];

  return {
    theme: THEME_NAMES.find((t) => t === v.theme) ?? fallback.theme,
    fontSize: num('fontSize'),
    lineHeight: num('lineHeight'),
    measure: num('measure'),
    ruby: bool('ruby'),
    effects: bool('effects'),
    sound: bool('sound'),
    volume: num('volume'),
    plain: bool('plain'),
  };
}
