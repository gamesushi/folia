/**
 * 基于原生 <dialog> 的面板。
 * 模态时焦点限制、Esc 关闭由浏览器提供；这里补齐点按空白处关闭、
 * 归还焦点（不滚动页面）以及非模态时的 Esc。
 */
export class Panel {
  readonly element: HTMLDialogElement;
  private trigger: HTMLElement | null = null;

  constructor(element: HTMLDialogElement) {
    this.element = element;
    element.addEventListener('close', () => {
      this.trigger?.focus({ preventScroll: true });
      this.trigger = null;
    });
    element.addEventListener('click', (event) => {
      if (event.target === element && this.isOutside(event)) this.close();
    });
    element.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !this.isModal) this.close();
    });
    // 在遮罩上滑动时不要带动后面的正文
    for (const type of ['wheel', 'touchmove'] as const) {
      element.addEventListener(
        type,
        (event) => {
          if (event.target === element) event.preventDefault();
        },
        { passive: false }
      );
    }
  }

  get isOpen(): boolean {
    return this.element.open;
  }

  /** 已经打开时只更新焦点归还对象，内容由调用方替换 */
  open(trigger: HTMLElement | null, modal = true): void {
    this.trigger = trigger;
    if (this.isOpen) return;
    if (modal) this.element.showModal();
    else this.element.show();
  }

  close(): void {
    if (this.isOpen) this.element.close();
  }

  private get isModal(): boolean {
    return this.element.matches(':modal');
  }

  private isOutside({ clientX: x, clientY: y }: MouseEvent): boolean {
    const box = this.element.getBoundingClientRect();
    return x < box.left || x > box.right || y < box.top || y > box.bottom;
  }
}
