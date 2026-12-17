type Child = Node | string | null | false | undefined;
type Props = Record<string, string | number | boolean | EventListener | null | undefined>;

/**
 * 极小的建元素工具：字符串子节点一律成为文本节点，没有任何接受 HTML 字符串的入口。
 * `on*` 属性接受函数并注册监听器；值为 false / null / undefined 的属性不写入。
 */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Props = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (typeof value === 'function') element.addEventListener(name.slice(2), value);
    else if (value === true) element.setAttribute(name, '');
    else if (value !== false && value !== null && value !== undefined) {
      element.setAttribute(name, String(value));
    }
  }
  element.append(...children.filter((c): c is Node | string => !!c));
  return element;
}

/** 非按钮元素承担按钮职责时，需要响应的按键 */
export function isActivationKey(event: KeyboardEvent): boolean {
  return event.key === 'Enter' || event.key === ' ';
}

/** 读者想在新标签页或新窗口打开链接时，应交还给浏览器处理 */
export function opensElsewhere(event: Event): boolean {
  return event instanceof MouseEvent && (event.ctrlKey || event.metaKey || event.shiftKey || event.button !== 0);
}
