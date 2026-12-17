/**
 * 书籍内容模型（编译产物 = 阅读器的唯一输入）。
 *
 * 约束：
 * - 全部是可 JSON 序列化的纯数据，不含函数、HTML 字符串或脚本。
 * - 内容与表现分离：文字在 ContentNode 里，增强信息只以 Enhancement 附着，
 *   丢弃所有 Enhancement 之后正文必须仍然完整。
 * - 这里不出现产品品牌名（D-001）。
 */

/** 编译后模型的版本；与作者侧 manifest 的 formatVersion 相互独立。 */
export const BOOK_MODEL_VERSION = 1;

export interface Book {
  modelVersion: number;
  id: string;
  version: string;
  title: string;
  author: string | null;
  description: string | null;
  /** BCP 47 语言标签，例如 zh-CN */
  language: string;
  defaultTheme: ThemeName | null;
  chapters: Chapter[];
  entities: Record<string, Entity>;
  sounds: Record<string, Sound>;
}

export interface Chapter {
  id: string;
  /** 目录中显示的标题 */
  title: string;
  /** 作者源文件路径（相对书籍根目录），用于诊断与书内链接 */
  source: string;
  /** 第一个块恒为章标题（depth 1 的 heading） */
  blocks: ContentBlock[];
}

// ---------------------------------------------------------------- 块级

export interface HeadingNode {
  type: 'heading';
  depth: 1 | 2 | 3 | 4 | 5 | 6;
  children: ContentNode[];
}
export interface ParagraphNode {
  type: 'paragraph';
  children: ContentNode[];
}
export interface QuoteNode {
  type: 'quote';
  children: FlowNode[];
}
export interface ListNode {
  type: 'list';
  ordered: boolean;
  start: number;
  items: FlowNode[][];
}
export interface FigureNode {
  type: 'figure';
  image: ImageNode;
}
export interface CodeBlockNode {
  type: 'codeBlock';
  value: string;
}
export interface DividerNode {
  type: 'divider';
}

/** 可嵌套的块级内容 */
export type FlowNode =
  | HeadingNode
  | ParagraphNode
  | QuoteNode
  | ListNode
  | FigureNode
  | CodeBlockNode
  | DividerNode;

/** 顶层块：带稳定 ID，是阅读位置与书签的锚定单位 */
export type ContentBlock = FlowNode & {
  id: string;
  /** 源文件行号（1 起），用于诊断与未来的编辑器联动 */
  line: number;
};

// ---------------------------------------------------------------- 行内

export interface TextNode {
  type: 'text';
  value: string;
}
export interface StyledNode {
  type: 'emphasis' | 'strong' | 'delete';
  children: ContentNode[];
}
export interface CodeNode {
  type: 'code';
  value: string;
}
export interface BreakNode {
  type: 'break';
}
export interface LinkNode {
  type: 'link';
  target: LinkTarget;
  title: string | null;
  children: ContentNode[];
}
export type LinkTarget =
  | { kind: 'external'; href: string }
  | { kind: 'chapter'; chapterId: string };

export interface ImageNode {
  type: 'image';
  /** 相对书籍根目录的资源路径；null 表示资源缺失，阅读器显示替代文字 */
  src: string | null;
  alt: string;
  caption: string | null;
  width: number | null;
  height: number | null;
}
export interface EnhancementNode {
  type: 'enhancement';
  enhancement: Enhancement;
  children: ContentNode[];
}

export type ContentNode =
  | TextNode
  | StyledNode
  | CodeNode
  | BreakNode
  | LinkNode
  | ImageNode
  | EnhancementNode;

// ---------------------------------------------------------------- 增强

export const EFFECT_NAMES = ['fire'] as const;
export type EffectName = (typeof EFFECT_NAMES)[number];

/** 附着在一段文字上的可选增强。任何一项失效都不得影响文字本身。 */
export interface Enhancement {
  entityId?: string;
  ruby?: RubyRun[];
  cue?: Cue;
}

/** 注音片段。所有 base 依次拼接必须等于被注音的原文。 */
export interface RubyRun {
  base: string;
  annotation: string | null;
}

/** 由读者主动点击触发的一次性视听提示 */
export interface Cue {
  effect?: EffectName;
  soundId?: string;
}

// ---------------------------------------------------------------- 知识与资源

export const ENTITY_TYPES = ['character', 'location', 'item'] as const;
export type EntityType = (typeof ENTITY_TYPES)[number];

export interface Entity {
  id: string;
  type: EntityType;
  name: string;
  aliases: string[];
  summary: string;
  facts: Array<{ label: string; value: string }>;
  relations: Array<{ targetId: string; label: string }>;
  portrait: ImageNode | null;
}

export interface Sound {
  src: string;
}

// ---------------------------------------------------------------- 主题

export const THEME_NAMES = ['light', 'parchment', 'dark'] as const;
export type ThemeName = (typeof THEME_NAMES)[number];
