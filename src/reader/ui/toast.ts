import { h } from '../dom';

interface ToastOptions {
  action?: { label: string; run: () => void };
  /** 毫秒；带操作按钮的提示应给读者足够时间 */
  duration?: number;
}

/** 页面底部的单条提示，后来的替换先前的 */
export class Toast {
  readonly element = h('div', { class: 'toast', role: 'status' });
  private timer = 0;

  show(message: string, { action, duration = 4000 }: ToastOptions = {}): void {
    window.clearTimeout(this.timer);
    const run = (): void => {
      this.hide();
      action?.run();
    };
    this.element.replaceChildren(
      h('span', {}, message),
      ...(action ? [h('button', { type: 'button', class: 'text-button', onclick: run }, action.label)] : [])
    );
    this.element.classList.add('is-visible');
    this.timer = window.setTimeout(() => this.hide(), duration);
  }

  hide(): void {
    window.clearTimeout(this.timer);
    this.element.classList.remove('is-visible');
    this.element.replaceChildren();
  }
}
