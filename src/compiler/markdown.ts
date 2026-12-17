/**
 * Markdown 章节 → ContentBlock[]
 *
 * 流程：micromark 分词（含增强语法扩展）→ mdast → 本模块转换为受限的内容模型。
 * 转换是白名单式的：未识别的节点退化为文字并报告，绝不透传 HTML。
 * 总原则：任何增强或资源失效，都只丢增强，不丢文字。
 */
import { fromMarkdown } from 'mdast-util-from-markdown';
import { gfmStrikethroughFromMarkdown } from 'mdast-util-gfm-strikethrough';
import { toString } from 'mdast-util-to-string';
import { cjkFriendlyExtension } from 'micromark-extension-cjk-friendly';
import { gfmStrikethroughCjkFriendly } from 'micromark-extension-cjk-friendly-gfm-strikethrough';
import type { Definition, Nodes, PhrasingContent, Root, RootContent } from 'mdast';

import {
  EFFECT_NAMES,
  type ContentBlock,
  type ContentNode,
  type Cue,
  type Enhancement,
  type FlowNode,
  type ImageNode,
  type LinkTarget,
} from '../core/model/book';
import { flowText, inlineText } from '../core/model/text';
import { safeExternalHref } from '../core/model/urlPolicy';
import { createBlockIdFactory } from './blockId';
import type { Diagnostic, Report } from './diagnostics';
import {
  enhancementFromMarkdown,
  enhancementSyntax,
  parseAttributes,
  type EnhancementMdast,
} from './enhancementSyntax';
import { segmentRuby } from './ruby';
import { normalizeSoftBreaks } from './softBreak';

export interface ChapterContext {
  /** 章节源文件，用于诊断 */
  file: string;
  hasEntity(id: string): boolean;
  hasSound(id: string): boolean;
  /** 书内链接 → 章节 ID；找不到返回 null */
  resolveChapter(url: string): string | null;
  /** 解析图片；不可用时负责报告，并返回 null */
  resolveImage(
    url: string,
    at: Pick<Diagnostic, 'file' | 'line' | 'column'>
  ): { src: string; width: number | null; height: number | null } | null;
  report: Report;
}

const KNOWN_ATTRIBUTES = new Set(['ref', 'ruby', 'fx', 'sound', 'trigger']);

export function parseChapter(markdown: string, ctx: ChapterContext): ContentBlock[] {
  const tree = fromMarkdown(markdown, {
    extensions: [cjkFriendlyExtension(), gfmStrikethroughCjkFriendly(), enhancementSyntax()],
    mdastExtensions: [gfmStrikethroughFromMarkdown(), enhancementFromMarkdown()],
  });
  return new ChapterConverter(markdown, tree, ctx).convert();
}

/** 当前位置外层的语境，用来阻止交互元素互相嵌套 */
interface InlineScope {
  insideLink: boolean;
  insideTrigger: boolean;
}
const TOP_SCOPE: InlineScope = { insideLink: false, insideTrigger: false };

class ChapterConverter {
  private readonly markdown: string;
  private readonly tree: Root;
  private readonly ctx: ChapterContext;
  private readonly definitions = new Map<string, Definition>();

  constructor(markdown: string, tree: Root, ctx: ChapterContext) {
    this.markdown = markdown;
    this.tree = tree;
    this.ctx = ctx;
    this.collectDefinitions(tree);
  }

  convert(): ContentBlock[] {
    const nextId = createBlockIdFactory();
    const blocks: ContentBlock[] = [];
    for (const node of this.tree.children) {
      for (const flow of this.flow(node)) {
        const key =
          flow.type === 'figure' ? `${flow.image.src ?? ''} ${flow.image.alt}` : flowText(flow);
        blocks.push({ ...flow, id: nextId(flow.type, key), line: node.position?.start.line ?? 1 });
      }
    }
    return blocks;
  }

  private collectDefinitions(node: Nodes): void {
    if (node.type === 'definition' && !this.definitions.has(node.identifier)) {
      this.definitions.set(node.identifier, node);
    }
    if ('children' in node) node.children.forEach((child) => this.collectDefinitions(child));
  }

  // -------------------------------------------------------------- 块级

  private flow(node: RootContent): FlowNode[] {
    switch (node.type) {
      case 'heading':
        return [{ type: 'heading', depth: node.depth, children: this.phrasing(node.children) }];

      case 'paragraph': {
        const children = this.phrasing(node.children);
        const visible = children.filter((c) => c.type !== 'text' || c.value.trim() !== '');
        if (visible.length === 1 && visible[0].type === 'image') {
          return [{ type: 'figure', image: visible[0] }];
        }
        return visible.length === 0 ? [] : [{ type: 'paragraph', children }];
      }

      case 'blockquote':
        return [{ type: 'quote', children: node.children.flatMap((c) => this.flow(c)) }];

      case 'list':
        return [
          {
            type: 'list',
            ordered: node.ordered ?? false,
            start: node.start ?? 1,
            items: node.children.map((item) => item.children.flatMap((c) => this.flow(c))),
          },
        ];

      case 'code':
        return [{ type: 'codeBlock', value: node.value }];

      case 'thematicBreak':
        return [{ type: 'divider' }];

      case 'definition':
        return [];

      case 'html':
        if (isHtmlComment(node.value)) return [];
        this.warn(node, 'raw-html', '不支持原始 HTML，已作为普通文字显示');
        return [{ type: 'paragraph', children: [{ type: 'text', value: node.value }] }];

      default: {
        const text = toString(node);
        this.warn(node, 'unsupported-block', `不支持的 Markdown 块 ${node.type}，已退化为文字`);
        return text ? [{ type: 'paragraph', children: [{ type: 'text', value: text }] }] : [];
      }
    }
  }

  // -------------------------------------------------------------- 行内

  private phrasing(nodes: readonly PhrasingContent[]): ContentNode[] {
    const out = this.inline(nodes, TOP_SCOPE);
    normalizeSoftBreaks(out);
    return out;
  }

  private inline(nodes: readonly PhrasingContent[], scope: InlineScope): ContentNode[] {
    const out: ContentNode[] = [];
    for (const node of nodes) {
      for (const converted of this.inlineNode(node, scope)) {
        const previous = out[out.length - 1];
        if (converted.type === 'text' && previous?.type === 'text') {
          previous.value += converted.value;
        } else {
          out.push(converted);
        }
      }
    }
    return out;
  }

  private inlineNode(node: PhrasingContent, scope: InlineScope): ContentNode[] {
    switch (node.type) {
      case 'text':
        this.lintUnparsedEnhancement(node);
        return [{ type: 'text', value: node.value }];

      case 'emphasis':
      case 'strong':
      case 'delete':
        return [{ type: node.type, children: this.inline(node.children, scope) }];

      case 'inlineCode':
        return [{ type: 'code', value: node.value }];

      case 'break':
        return [{ type: 'break' }];

      case 'link':
        return this.link(node, node.url, node.title ?? null, node.children, scope);

      case 'linkReference': {
        const definition = this.definitions.get(node.identifier);
        if (!definition) return this.inline(node.children, scope);
        return this.link(node, definition.url, definition.title ?? null, node.children, scope);
      }

      case 'image':
        return [this.image(node, node.url, node.alt ?? '', node.title ?? null)];

      case 'imageReference': {
        const definition = this.definitions.get(node.identifier);
        return [this.image(node, definition?.url ?? '', node.alt ?? '', definition?.title ?? null)];
      }

      case 'html':
        if (isHtmlComment(node.value)) return [];
        this.warn(node, 'raw-html', `不支持原始 HTML ${node.value}，已作为普通文字显示`);
        return [{ type: 'text', value: node.value }];

      case 'enhancement':
        return this.enhancement(node, scope);

      default: {
        this.warn(node, 'unsupported-inline', `不支持的 Markdown 行内元素 ${node.type}，已退化为文字`);
        return [{ type: 'text', value: toString(node) }];
      }
    }
  }

  private link(
    node: Nodes,
    url: string,
    title: string | null,
    children: readonly PhrasingContent[],
    scope: InlineScope
  ): ContentNode[] {
    if (scope.insideTrigger) {
      this.warn(node, 'nested-interaction', '可点击的增强文字内不能再包含链接，已保留文字');
      return this.inline(children, scope);
    }
    const target = this.linkTarget(url);
    if (!target) {
      this.warn(node, 'unsafe-url', `链接地址不可用或不被允许：${url}，已保留文字`);
      return this.inline(children, scope);
    }
    return [
      { type: 'link', target, title, children: this.inline(children, { ...scope, insideLink: true }) },
    ];
  }

  private linkTarget(url: string): LinkTarget | null {
    const chapterId = this.ctx.resolveChapter(url);
    if (chapterId) return { kind: 'chapter', chapterId };
    const href = safeExternalHref(url);
    return href ? { kind: 'external', href } : null;
  }

  private image(node: Nodes, url: string, alt: string, caption: string | null): ImageNode {
    if (!alt.trim()) this.warn(node, 'missing-alt', `图片缺少替代文字：${url}`);
    const image = this.ctx.resolveImage(url, this.at(node));
    return {
      type: 'image',
      src: image?.src ?? null,
      alt,
      caption,
      width: image?.width ?? null,
      height: image?.height ?? null,
    };
  }

  // -------------------------------------------------------------- 增强

  private enhancement(node: EnhancementMdast, scope: InlineScope): ContentNode[] {
    const { attributes, errors } = parseAttributes(node.raw);
    if (errors.length > 0) {
      this.warn(node, 'malformed-enhancement', `${errors.join('；')}。已忽略此处增强，保留文字`);
      return this.inline(node.children, scope);
    }
    for (const key of attributes.keys()) {
      if (!KNOWN_ATTRIBUTES.has(key)) {
        this.warn(node, 'unknown-attribute', `未知的增强属性 ${key}，已忽略`);
      }
    }

    const enhancement: Enhancement = {};
    const entityId = this.entityRef(node, attributes.get('ref'));
    const cue = this.cue(node, attributes);

    if (entityId && cue) {
      this.warn(node, 'conflicting-enhancement', 'ref 不能与 fx / sound 用在同一处文字上，已保留 ref');
    }
    if (entityId || cue) {
      if (scope.insideLink || scope.insideTrigger) {
        this.warn(node, 'nested-interaction', '链接或其他可点击文字内不能再放可点击增强，已保留文字');
      } else if (entityId) {
        enhancement.entityId = entityId;
      } else if (cue) {
        enhancement.cue = cue;
      }
    }

    const children = this.inline(node.children, {
      ...scope,
      insideTrigger: scope.insideTrigger || !!enhancement.entityId || !!enhancement.cue,
    });
    const ruby = attributes.get('ruby');
    if (ruby !== undefined) this.applyRuby(node, ruby, children, enhancement);

    const isEmpty = Object.keys(enhancement).length === 0;
    return isEmpty ? children : [{ type: 'enhancement', enhancement, children }];
  }

  private entityRef(node: Nodes, ref: string | undefined): string | null {
    if (ref === undefined) return null;
    if (this.ctx.hasEntity(ref)) return ref;
    this.warn(node, 'missing-entity', `找不到知识条目 ${ref}，已保留文字`);
    return null;
  }

  private cue(node: Nodes, attributes: Map<string, string>): Cue | null {
    const cue: Cue = {};
    const fx = attributes.get('fx');
    const sound = attributes.get('sound');
    const trigger = attributes.get('trigger');

    if (fx !== undefined) {
      const effect = EFFECT_NAMES.find((name) => name === fx);
      if (effect) cue.effect = effect;
      else this.warn(node, 'unknown-effect', `未知特效 ${fx}，可用：${EFFECT_NAMES.join('、')}`);
    }
    if (sound !== undefined) {
      if (this.ctx.hasSound(sound)) cue.soundId = sound;
      else this.warn(node, 'missing-sound', `找不到音效 ${sound}，已忽略`);
    }
    if (trigger !== undefined && trigger !== 'click') {
      this.warn(node, 'unsupported-trigger', `目前只支持 trigger="click"，已按点击处理：${trigger}`);
    }
    return cue.effect || cue.soundId ? cue : null;
  }

  private applyRuby(
    node: Nodes,
    annotation: string,
    children: readonly ContentNode[],
    enhancement: Enhancement
  ): void {
    if (annotation === '') {
      this.warn(node, 'empty-ruby', '注音内容为空，已忽略');
      return;
    }
    if (children.some((child) => child.type !== 'text')) {
      this.warn(node, 'ruby-nested-markup', '注音文字内不能包含其他格式，请把格式写在注音外层。已忽略注音');
      return;
    }
    const base = inlineText(children);
    const { runs, mismatched } = segmentRuby(base, annotation);
    if (mismatched) {
      this.warn(node, 'ruby-mismatch', `“${base}”的汉字数与注音“${annotation}”的音节数不一致，已整词标注`);
    }
    enhancement.ruby = runs;
  }

  /** 形如 `]{ref=` 却没有被解析的文字，多半是作者写错了；转义过的除外 */
  private lintUnparsedEnhancement(node: Extract<PhrasingContent, { type: 'text' }>): void {
    const { start, end } = node.position ?? {};
    if (start?.offset === undefined || end?.offset === undefined) return;
    const raw = this.markdown.slice(start.offset, end.offset);
    if (/(?<!\\)\]\{\s*(?:ref|ruby|fx|sound)\b/.test(raw)) {
      this.warn(node, 'unparsed-enhancement', '疑似未闭合或跨行的增强语法，已作为普通文字显示');
    }
  }

  // -------------------------------------------------------------- 诊断

  private at(node: Nodes): Pick<Diagnostic, 'file' | 'line' | 'column'> {
    return {
      file: this.ctx.file,
      line: node.position?.start.line,
      column: node.position?.start.column,
    };
  }

  private warn(node: Nodes, code: string, message: string): void {
    this.ctx.report({ severity: 'warning', code, message, ...this.at(node) });
  }
}

function isHtmlComment(value: string): boolean {
  return /^\s*(?:<!--[\s\S]*?-->\s*)+$/.test(value);
}
