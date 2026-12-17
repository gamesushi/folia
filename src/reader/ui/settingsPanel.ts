import type { ThemeName } from '../../core/model/book';
import { SETTING_RANGES, type ReadingSettings } from '../../core/model/settings';
import { h } from '../dom';
import { Panel } from './panel';

const THEMES: ReadonlyArray<{ value: ThemeName; label: string }> = [
  { value: 'light', label: '浅色' },
  { value: 'parchment', label: '羊皮纸' },
  { value: 'dark', label: '深色' },
];

type RangeKey = keyof typeof SETTING_RANGES;
type SwitchKey = 'ruby' | 'effects' | 'sound' | 'plain';

const RANGES: Record<RangeKey, { label: string; format: (value: number) => string }> = {
  fontSize: { label: '字号', format: (v) => `${v}` },
  lineHeight: { label: '行距', format: (v) => v.toFixed(1) },
  measure: { label: '正文宽度', format: (v) => `每行约 ${v} 字` },
  volume: { label: '音量', format: (v) => `${Math.round(v * 100)}%` },
};

interface SettingsActions {
  change(patch: Partial<ReadingSettings>): void;
  reset(): void;
}

/** 阅读设置。所有改动即时生效并保存，没有“确定”步骤。 */
export class SettingsPanel {
  readonly element: HTMLDialogElement;
  private readonly panel: Panel;
  private readonly actions: SettingsActions;
  private readonly themes = new Map<ThemeName, HTMLInputElement>();
  private readonly ranges = new Map<RangeKey, { input: HTMLInputElement; output: HTMLOutputElement }>();
  private readonly switches = new Map<SwitchKey, HTMLInputElement>();
  private readonly motionNote = h('p', { class: 'hint' }, '系统已开启“减少动态效果”，特效会以静态变色代替。');

  constructor(actions: SettingsActions) {
    this.actions = actions;
    this.element = h(
      'dialog',
      { class: 'panel panel-end settings', 'aria-labelledby': 'settings-title' },
      h(
        'div',
        { class: 'panel-header' },
        h('h2', { id: 'settings-title' }, '设置'),
        h('button', { type: 'button', class: 'text-button', onclick: () => this.panel.close() }, '关闭')
      ),
      h('fieldset', { class: 'theme-options' }, h('legend', {}, '纸色'), ...THEMES.map((t) => this.theme(t))),
      this.range('fontSize'),
      this.range('lineHeight'),
      this.range('measure'),
      h('hr'),
      this.toggle('ruby', '注音', '显示作者标注的拼音与假名'),
      this.toggle('effects', '特效', '点击下方有圆点的文字时播放'),
      this.motionNote,
      this.toggle('sound', '音效', '只在点击后响起'),
      this.range('volume'),
      this.toggle('plain', '纯文本', '隐藏全部增强，只留下正文'),
      h('button', { type: 'button', class: 'text-button reset', onclick: () => actions.reset() }, '恢复默认设置')
    );
    this.panel = new Panel(this.element);
  }

  open(trigger: HTMLElement): void {
    this.panel.open(trigger);
  }

  update(settings: ReadingSettings, reducedMotion: boolean): void {
    this.themes.get(settings.theme)!.checked = true;
    for (const [key, { input, output }] of this.ranges) {
      input.value = String(settings[key]);
      const text = RANGES[key].format(settings[key]);
      output.value = text;
      input.setAttribute('aria-valuetext', text);
    }
    for (const [key, input] of this.switches) {
      input.checked = settings[key];
      input.disabled = settings.plain && key !== 'plain';
    }
    this.ranges.get('volume')!.input.disabled = settings.plain || !settings.sound;
    this.motionNote.hidden = !reducedMotion;
  }

  private theme({ value, label }: { value: ThemeName; label: string }): HTMLElement {
    const input = h('input', {
      type: 'radio',
      name: 'theme',
      value,
      onchange: () => this.actions.change({ theme: value }),
    });
    this.themes.set(value, input);
    return h('label', { class: 'swatch', 'data-theme': value }, input, h('span', {}, label));
  }

  private range(key: RangeKey): HTMLElement {
    const id = `setting-${key}`;
    const output = h('output', { for: id });
    const input = h('input', {
      type: 'range',
      id,
      ...SETTING_RANGES[key],
      oninput: () => this.actions.change({ [key]: input.valueAsNumber }),
    });
    this.ranges.set(key, { input, output });
    // output 也是可被 label 关联的元素，因此必须用 for 明确指向滑块
    return h('div', { class: 'field' }, h('label', { for: id }, RANGES[key].label), output, input);
  }

  private toggle(key: SwitchKey, label: string, hint: string): HTMLElement {
    const id = `setting-${key}`;
    const input = h('input', {
      type: 'checkbox',
      role: 'switch',
      id,
      'aria-describedby': `${id}-hint`,
      onchange: () => this.actions.change({ [key]: input.checked }),
    });
    this.switches.set(key, input);
    return h(
      'div',
      { class: 'toggle' },
      h('label', { for: id }, label),
      h('small', { id: `${id}-hint` }, hint),
      input
    );
  }
}
