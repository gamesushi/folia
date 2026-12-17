import type { Book, Entity, EntityType } from '../core/model/book';
import { h } from '../reader/dom';
import { renderImage } from '../reader/renderBook';
import { Panel } from '../reader/ui/panel';

const TYPE_LABELS: Record<EntityType, string> = {
  character: '人物',
  location: '地点',
  item: '物品',
};

/** 侧栏卡片的宽度范围，以及它与版心、窗口边缘的总间距 */
const SIDE_WIDTH = { min: 240, max: 320 };
const SIDE_GAP = 40;

/**
 * 知识卡片。
 *
 * 版心旁有足够空白时作为非模态侧栏显示，可以边看边读；
 * 否则（手机、窄窗口、宽版心）从底部弹出并接管焦点。
 * 两种形态都是浮层，不改变正文排版，因此阅读位置不受影响。
 */
export class EntityCard {
  readonly element: HTMLDialogElement;
  private readonly panel: Panel;
  private readonly body = h('div', { class: 'card-body' });
  private readonly heading = h('h2', { id: 'entity-card-title', tabindex: -1 });
  private readonly kind = h('p', { class: 'card-kind' });
  private readonly entities: Book['entities'];
  private readonly baseUrl: string;

  constructor(entities: Book['entities'], baseUrl: string) {
    this.entities = entities;
    this.baseUrl = baseUrl;
    this.element = h(
      'dialog',
      { class: 'panel card', 'aria-labelledby': this.heading.id },
      h(
        'div',
        { class: 'panel-header' },
        h('div', {}, this.heading, this.kind),
        h('button', { type: 'button', class: 'text-button', onclick: () => this.panel.close() }, '关闭')
      ),
      this.body
    );
    this.panel = new Panel(this.element);
  }

  open(entityId: string, trigger: HTMLElement, textColumn: DOMRect): void {
    const entity = this.entities[entityId];
    if (!entity) return;
    if (!this.panel.isOpen) {
      const space = document.documentElement.clientWidth - textColumn.right - SIDE_GAP;
      const side = space >= SIDE_WIDTH.min;
      this.element.classList.toggle('card-side', side);
      this.element.style.width = side ? `${Math.min(space, SIDE_WIDTH.max)}px` : '';
      this.render(entity);
      this.panel.open(trigger, !side);
    } else {
      this.render(entity);
      this.panel.open(trigger);
    }
    this.heading.focus({ preventScroll: true });
  }

  close(): void {
    this.panel.close();
  }

  private render(entity: Entity): void {
    this.heading.textContent = entity.name;
    this.kind.textContent = TYPE_LABELS[entity.type];
    const aliases = entity.aliases.length > 0 && entity.aliases.join('、');

    this.body.replaceChildren(
      ...[
        entity.portrait && renderImage(entity.portrait, this.baseUrl),
        h('p', { class: 'card-summary' }, entity.summary || '暂无简介'),
        (aliases || entity.facts.length > 0) &&
          h(
            'dl',
            { class: 'card-facts' },
            ...(aliases ? [h('dt', {}, '又称'), h('dd', {}, aliases)] : []),
            ...entity.facts.flatMap(({ label, value }) => [h('dt', {}, label), h('dd', {}, value)])
          ),
        entity.relations.length > 0 && this.relations(entity),
      ].filter((node): node is HTMLElement => !!node)
    );
    this.body.scrollTop = 0;
  }

  private relations(entity: Entity): HTMLElement {
    const items = entity.relations.flatMap(({ targetId, label }) => {
      const target = this.entities[targetId];
      if (!target) return [];
      const show = (): void => {
        this.render(target);
        this.heading.focus({ preventScroll: true });
      };
      return [
        h(
          'li',
          {},
          h('button', { type: 'button', class: 'relation', onclick: show }, h('span', {}, target.name), h('small', {}, label))
        ),
      ];
    });
    return h('section', {}, h('h3', {}, '相关'), h('ul', { class: 'card-relations' }, ...items));
  }
}
