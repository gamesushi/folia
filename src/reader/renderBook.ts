/**
 * Book → 语义化 DOM。
 *
 * 正文全部由浏览器排版，选择、复制、查找、朗读都使用原生能力。
 * 不变量：每个顶层块的 DOM 文字（排除注音与 data-nontext）等于 flowText(block)。
 */
import type {
  Book,
  ContentBlock,
  ContentNode,
  EnhancementNode,
  Enhancement,
  FlowNode,
  ImageNode,
  RubyRun,
} from '../core/model/book';
import { isAssetPath, safeExternalHref } from '../core/model/urlPolicy';
import { h } from './dom';

export interface RenderOptions {
  /** 书籍目录的绝对地址，以 / 结尾 */
  baseUrl: string;
  /** false 时不生成任何增强元素，得到纯文本阅读版 */
  enhancements: boolean;
}

export interface RenderedBook {
  root: HTMLElement;
  /** blocks[章][块]，与 Book 中的下标一一对应 */
  blocks: HTMLElement[][];
  /** 可点击的增强文字 */
  triggers: Map<HTMLElement, Enhancement>;
}

/** 不属于正文的文字（图注、替代文字），不参与阅读位置计算 */
const NON_TEXT = { 'data-nontext': true };

export function chapterHref(chapterId: string): string {
  return `#/${chapterId}`;
}

export function renderBook(book: Book, options: RenderOptions): RenderedBook {
  return new BookRenderer(options).render(book);
}

/** 书内资源的绝对地址；路径不合规时返回 null */
export function assetUrl(baseUrl: string, path: string, kind: 'image' | 'audio'): string | null {
  if (!isAssetPath(path, kind)) return null;
  return new URL(path.split('/').map(encodeURIComponent).join('/'), baseUrl).href;
}

export function renderImage(image: ImageNode, baseUrl: string): HTMLElement {
  const url = image.src && assetUrl(baseUrl, image.src, 'image');
  if (!url) return missingImage(image.alt);
  const element = h('img', {
    src: url,
    alt: image.alt,
    width: image.width,
    height: image.height,
    decoding: 'async',
  });
  element.addEventListener('error', () => element.replaceWith(missingImage(image.alt)), { once: true });
  return element;
}

function missingImage(alt: string): HTMLElement {
  return h('span', { class: 'image-missing', ...NON_TEXT }, alt ? `图片未能显示：${alt}` : '图片未能显示');
}

class BookRenderer {
  private readonly options: RenderOptions;
  private readonly triggers = new Map<HTMLElement, Enhancement>();

  constructor(options: RenderOptions) {
    this.options = options;
  }

  render(book: Book): RenderedBook {
    const root = h(
      'article',
      { class: 'book', lang: book.language },
      h(
        'header',
        { class: 'cover' },
        h('h1', { class: 'cover-title' }, book.title),
        book.description && h('p', { class: 'cover-description' }, book.description),
        book.author && h('p', { class: 'cover-author' }, book.author)
      )
    );
    const blocks = book.chapters.map((chapter, index) => {
      const elements = chapter.blocks.map((block) => this.block(block));
      const titleId = `chapter-title-${index + 1}`;
      elements[0].id = titleId;
      root.append(
        h('section', { class: 'chapter', 'data-chapter': chapter.id, 'aria-labelledby': titleId }, ...elements)
      );
      return elements;
    });
    return { root, blocks, triggers: this.triggers };
  }

  private block(block: ContentBlock): HTMLElement {
    const element = this.flow(block);
    element.dataset.block = block.id;
    return element;
  }

  private flow(node: FlowNode): HTMLElement {
    switch (node.type) {
      case 'heading': {
        // 书名占用 h1，章标题从 h2 开始
        const level = Math.min(6, node.depth + 1) as 2 | 3 | 4 | 5 | 6;
        return h(`h${level}`, {}, ...this.inline(node.children));
      }
      case 'paragraph':
        return h('p', {}, ...this.inline(node.children));
      case 'quote':
        return h('blockquote', {}, ...node.children.map((c) => this.flow(c)));
      case 'list': {
        const items = node.items.map((item) => h('li', {}, ...item.map((c) => this.flow(c))));
        return node.ordered
          ? h('ol', { start: node.start === 1 ? null : node.start }, ...items)
          : h('ul', {}, ...items);
      }
      case 'figure':
        return h(
          'figure',
          {},
          renderImage(node.image, this.options.baseUrl),
          node.image.caption && h('figcaption', NON_TEXT, node.image.caption)
        );
      case 'codeBlock':
        return h('pre', { tabindex: 0 }, h('code', {}, node.value));
      case 'divider':
        return h('hr');
    }
  }

  private inline(nodes: readonly ContentNode[]): Array<Node | string> {
    return nodes.flatMap((node) => this.inlineNode(node));
  }

  private inlineNode(node: ContentNode): Array<Node | string> {
    switch (node.type) {
      case 'text':
        return [node.value];
      case 'emphasis':
        return [h('em', {}, ...this.inline(node.children))];
      case 'strong':
        return [h('strong', {}, ...this.inline(node.children))];
      case 'delete':
        return [h('del', {}, ...this.inline(node.children))];
      case 'code':
        return [h('code', {}, node.value)];
      case 'break':
        return [h('br')];
      case 'image':
        return [renderImage(node, this.options.baseUrl)];
      case 'link': {
        const children = this.inline(node.children);
        if (node.target.kind === 'chapter') {
          const { chapterId } = node.target;
          return [h('a', { href: chapterHref(chapterId), title: node.title }, ...children)];
        }
        const href = safeExternalHref(node.target.href);
        if (!href) return children;
        const external = { target: '_blank', rel: 'noopener noreferrer' };
        return [h('a', { href, title: node.title, ...external }, ...children)];
      }
      case 'enhancement':
        return this.enhancement(node);
    }
  }

  private enhancement({ enhancement, children }: EnhancementNode): Array<Node | string> {
    if (!this.options.enhancements) return this.inline(children);
    const content = enhancement.ruby ? renderRuby(enhancement.ruby) : this.inline(children);
    if (!enhancement.entityId && !enhancement.cue) return content;

    // 用 span 而不是 button：按钮内的文字在多数浏览器中不能跨行，也不参与选择与复制
    const element = enhancement.entityId
      ? h('span', { class: 'entity-ref', role: 'button', tabindex: 0, 'aria-haspopup': 'dialog' }, ...content)
      : h('span', { class: 'cue' }, ...content);
    this.triggers.set(element, enhancement);
    return [element];
  }
}

/** 每个注音单元各用一个 ruby 元素，词语可以在任意两字之间换行 */
function renderRuby(runs: readonly RubyRun[]): Array<Node | string> {
  return runs.map(({ base, annotation }) =>
    annotation === null ? base : h('ruby', {}, base, h('rt', {}, annotation))
  );
}
