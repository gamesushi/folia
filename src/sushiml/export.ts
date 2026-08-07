/**
 * 内容层零渲染导出（TTS / 终端）
 *
 * 三层模型的核心卖点：内容层（SushiDocument IR）与渲染层完全解耦，
 * 因此可以在「不实例化任何渲染器、不触碰 DOM / Canvas / p5」的前提下，
 * 直接把故事导出为可供 TTS 引擎或终端消费的纯内容脚本。
 *
 * 本模块是 Phase 7「零渲染导出」研究方向的落地实现：
 *   - exportContentLayer()  把 IR 线性化为结构化的 ContentScript（可序列化）
 *   - toSSML()              产出 W3C SSML，标记词→<emphasis>，停顿→<break>，情绪→<prosody>
 *   - toTerminalScript()    产出可读的纯文本剧本（标记词用 **加粗**，分支可缩进）
 *   - toPlainText()         扁平纯文本（比 extractTextAndMeta 更完整：含分支体）
 *   - toJSON()              结构化 JSON（最便于程序二次消费）
 *
 * 全部为纯函数，无副作用、无 DOM 依赖，可在 Node CLI / 测试 / 浏览器中一致运行。
 */

import type {
  SushiDocument,
  SushiScene,
  SceneItem,
  SushiSentence,
  WordDirectives,
  SentenceDirectives,
} from './types';
import { END_TARGET } from './types';
import type { TokenResolver } from './parser';

// ============================================================
// 内容层结构化模型
// ============================================================

/** 行内标记词（与 [[word]]{指令} 对应），携带在行文本中的字符区间 */
export interface ContentLineMark {
  /** 标记词原文 */
  text: string;
  /** 在行文本中的起始字符偏移（含） */
  start: number;
  /** 在行文本中的结束字符偏移（不含） */
  end: number;
  /** [[word|注释]] 的注释 */
  annotation?: string;
  /** 词语级指令（color / enter / relation / glossary） */
  directives: WordDirectives;
  /** 场景内标记索引 */
  markIndex: number;
}

/** 内容段（场景体的有序执行流被扁平化后的单元） */
export type ContentSegment =
  | { type: 'line'; text: string; marks: ContentLineMark[]; directives: SentenceDirectives }
  | { type: 'choices'; choices: Array<{ text: string; target?: string; condition?: string }> }
  | { type: 'divert'; target: string }
  | { type: 'command'; name: string; args: string }
  | { type: 'logic'; code: string }
  /** 条件分支：condition 为 null 表示 @else 分支 */
  | { type: 'branch'; condition: string | null; body: ContentSegment[] };

/** 单个场景的内容（已扁平化） */
export interface ContentScene {
  id: string;
  mood: string;
  /** 场景级指令（frontmatter） */
  directives: Record<string, string | undefined>;
  segments: ContentSegment[];
}

/** 整篇故事的 ContentScript（零渲染导出的标准中间形态） */
export interface ContentScript {
  /** 可选标题（由导出选项注入） */
  title?: string;
  scenes: ContentScene[];
}

export interface ContentLayerOptions {
  /** 解析期 token 求值（插值 / 变体）。
   *  不提供时：expr → 空串，variant → 首项（seq 的第一次取值）。 */
  resolver?: TokenResolver;
  /** 是否在导出中保留 ~ 逻辑行（默认 false，逻辑行对 TTS/终端无意义） */
  includeLogic?: boolean;
  /** 导出脚本标题（写入 ContentScript.title，供终端/SSML 顶部展示） */
  title?: string;
}

// ============================================================
// 1. IR → ContentScript（零渲染线性化）
// ============================================================

/**
 * 把 SushiDocument 导出为结构化内容层。
 *
 * 不实例化渲染器、不触碰 DOM。所有场景按 sceneOrder 顺序遍历，
 * 分支体（@if 分支、选项分支体）被递归内联为 ContentSegment，
 * 因此导出的是「完整内容脚本」而非某条特定游玩路径。
 */
export function exportContentLayer(
  doc: SushiDocument,
  opts: ContentLayerOptions = {}
): ContentScript {
  const scenes: ContentScene[] = doc.sceneOrder.map((id) => {
    const scene = doc.scenes.get(id);
    if (!scene) {
      return { id, mood: 'default', directives: {}, segments: [] };
    }
    const segments: ContentSegment[] = [];
    walkItemsToContent(scene.items, segments, opts);
    return {
      id,
      mood: scene.frontmatter.mood || 'default',
      directives: scene.frontmatter as Record<string, string | undefined>,
      segments,
    };
  });
  return { title: opts.title, scenes };
}

/** 递归把场景项转为内容段 */
function walkItemsToContent(
  items: SceneItem[],
  out: ContentSegment[],
  opts: ContentLayerOptions
): void {
  for (const item of items) {
    switch (item.kind) {
      case 'sentence': {
        const { text, marks } = sentenceToContent(item.sentence, opts.resolver);
        out.push({ type: 'line', text, marks, directives: item.sentence.directives });
        break;
      }
      case 'choices': {
        out.push({
          type: 'choices',
          choices: item.choices.map((c) => ({
            text: c.text,
            target: c.target && c.target !== END_TARGET ? c.target : undefined,
            condition: c.condition,
          })),
        });
        break;
      }
      case 'divert': {
        if (item.target !== END_TARGET) {
          out.push({ type: 'divert', target: item.target });
        }
        break;
      }
      case 'command': {
        out.push({ type: 'command', name: item.name, args: item.argsSource });
        break;
      }
      case 'logic': {
        if (opts.includeLogic) out.push({ type: 'logic', code: item.code });
        break;
      }
      case 'if': {
        for (const branch of item.branches) {
          const body: ContentSegment[] = [];
          walkItemsToContent(branch.body, body, opts);
          out.push({ type: 'branch', condition: branch.condition, body });
        }
        break;
      }
    }
  }
}

/**
 * 把单个句子解析为「纯文本 + 标记词区间」。
 * 直接遍历 token（而非逐字素重建），以获得精确的标记词起止偏移，
 * 供 SSML <emphasis> / 终端 **加粗** 使用。
 */
function sentenceToContent(
  sentence: SushiSentence,
  resolver?: TokenResolver
): { text: string; marks: ContentLineMark[] } {
  let text = '';
  const marks: ContentLineMark[] = [];

  for (const tok of sentence.tokens) {
    switch (tok.type) {
      case 'text':
        text += tok.value;
        break;
      case 'marked': {
        const start = text.length;
        text += tok.text;
        marks.push({
          text: tok.text,
          start,
          end: text.length,
          annotation: tok.annotation,
          directives: tok.directives,
          markIndex: tok.markIndex,
        });
        break;
      }
      case 'expr':
        text += resolver ? resolver(tok) : '';
        break;
      case 'variant':
        text += resolver ? resolver(tok) : (tok.items[0] ?? '');
        break;
    }
  }

  return { text, marks };
}

// ============================================================
// 2. 序列化器
// ============================================================

/**
 * 导出为 W3C SSML 1.1。
 * - 场景包一层 <prosody>（按 mood 调整 rate/pitch）
 * - 行 → <s>，标记词 → <emphasis level="strong">
 * - 行尾 pause / pause-after → <break time="...">
 * - 选项 / 跳转 / 命令 / 条件分支 → 注释（TTS 安全，不朗读）
 */
export function toSSML(
  script: ContentScript,
  opts: { title?: string } = {}
): string {
  const title = opts.title ?? script.title;
  const parts: string[] = [];
  parts.push(
    '<speak version="1.1" xmlns="http://www.w3.org/2001/10/synthesis/ssml">'
  );
  if (title) {
    parts.push(`<!-- ${escapeXml(title)} -->`);
  }

  for (const scene of script.scenes) {
    const prosody = MOOD_PROSODY[scene.mood];
    const open = prosody
      ? `<prosody${prosody.rate ? ` rate="${prosody.rate}"` : ''}${prosody.pitch ? ` pitch="${prosody.pitch}"` : ''}>`
      : '';
    const close = prosody ? '</prosody>' : '';
    if (prosody || scene.mood !== 'default') {
      parts.push(`<!-- 场景: ${escapeXml(scene.id)} (mood: ${escapeXml(scene.mood)}) -->`);
    }
    parts.push(open);
    renderSegmentsSSML(scene.segments, parts, 1);
    parts.push(close);
  }

  parts.push('</speak>');
  return parts.join('\n');
}

function renderSegmentsSSML(
  segments: ContentSegment[],
  parts: string[],
  _depth: number
): void {
  for (const seg of segments) {
    switch (seg.type) {
      case 'line': {
        const inner = renderLineWithMarksSSML(seg.text, seg.marks);
        parts.push(`  <s>${inner}</s>`);
        const pauseMs = parseMs(seg.directives['pause-after'] || seg.directives.pause);
        if (pauseMs > 0) {
          parts.push(`  <break time="${pauseMs}ms"/>`);
        }
        break;
      }
      case 'choices': {
        for (const c of seg.choices) {
          const target = c.target ? ` → ${c.target}` : '';
          const cond = c.condition ? `[${c.condition}] ` : '';
          parts.push(`  <!-- 选项: ${cond}${escapeXml(c.text)}${escapeXml(target)} -->`);
        }
        break;
      }
      case 'divert':
        parts.push(`  <!-- 跳转: ${escapeXml(seg.target)} -->`);
        break;
      case 'command':
        parts.push(`  <!-- 命令: ${escapeXml(seg.name)}(${escapeXml(seg.args)}) -->`);
        break;
      case 'logic':
        parts.push(`  <!-- 逻辑: ${escapeXml(seg.code)} -->`);
        break;
      case 'branch': {
        const label = seg.condition === null ? '否则' : `若 ${seg.condition}`;
        parts.push(`  <!-- ${label} -->`);
        renderSegmentsSSML(seg.body, parts, _depth + 1);
        parts.push(`  <!-- 结束${label} -->`);
        break;
      }
    }
  }
}

function renderLineWithMarksSSML(text: string, marks: ContentLineMark[]): string {
  if (marks.length === 0) return escapeXml(text);
  const sorted = [...marks].sort((a, b) => a.start - b.start);
  let out = '';
  let cursor = 0;
  for (const m of sorted) {
    if (m.start < cursor) continue; // 重叠容错：跳过
    out += escapeXml(text.slice(cursor, m.start));
    out += `<emphasis level="strong">${escapeXml(text.slice(m.start, m.end))}</emphasis>`;
    cursor = m.end;
  }
  out += escapeXml(text.slice(cursor));
  return out;
}

/**
 * 导出为终端可读剧本（Markdown 风格）。
 * - 场景标题：`=== 场景 id · mood ===`
 * - 标记词：`**加粗**`
 * - 选项 / 跳转 / 命令缩进标注
 * - @if 分支：缩进 + `◇ 若 cond:` / `◇ 否则:`
 */
export function toTerminalScript(
  script: ContentScript,
  opts: { title?: string; markStyle?: 'markdown' | 'ansi' } = {}
): string {
  const title = opts.title ?? script.title;
  const markStyle = opts.markStyle ?? 'markdown';
  const lines: string[] = [];

  if (title) lines.push(`# ${title}`, '');

  for (const scene of script.scenes) {
    lines.push(`=== 场景 ${scene.id} · mood:${scene.mood} ===`);
    renderSegmentsTerminal(scene.segments, lines, 1, markStyle);
    lines.push('');
  }

  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n';
}

function renderSegmentsTerminal(
  segments: ContentSegment[],
  lines: string[],
  depth: number,
  markStyle: 'markdown' | 'ansi'
): void {
  const pad = '  '.repeat(depth);
  for (const seg of segments) {
    switch (seg.type) {
      case 'line':
        lines.push(`${pad}${renderLineWithMarksTerminal(seg.text, seg.marks, markStyle)}`);
        break;
      case 'choices':
        for (const c of seg.choices) {
          const target = c.target ? ` → ${c.target}` : '';
          const cond = c.condition ? `[${c.condition}] ` : '';
          lines.push(`${pad}▸ 选项: ${cond}${c.text}${target}`);
        }
        break;
      case 'divert':
        lines.push(`${pad}→ 跳转: ${seg.target}`);
        break;
      case 'command':
        lines.push(`${pad}⌘ 命令: ${seg.name}(${seg.args})`);
        break;
      case 'logic':
        lines.push(`${pad}~ ${seg.code}`);
        break;
      case 'branch': {
        const label = seg.condition === null ? '否则' : `若 ${seg.condition}`;
        lines.push(`${pad}◇ ${label}:`);
        renderSegmentsTerminal(seg.body, lines, depth + 1, markStyle);
        break;
      }
    }
  }
}

function renderLineWithMarksTerminal(
  text: string,
  marks: ContentLineMark[],
  markStyle: 'markdown' | 'ansi'
): string {
  if (marks.length === 0) return text;
  const sorted = [...marks].sort((a, b) => a.start - b.start);
  let out = '';
  let cursor = 0;
  for (const m of sorted) {
    if (m.start < cursor) continue;
    out += text.slice(cursor, m.start);
    const word = text.slice(m.start, m.end);
    out += markStyle === 'ansi' ? `\x1b[1m${word}\x1b[0m` : `**${word}**`;
    cursor = m.end;
  }
  out += text.slice(cursor);
  return out;
}

/** 扁平纯文本（含分支体，比 extractTextAndMeta 更完整） */
export function toPlainText(script: ContentScript): string {
  const blocks: string[] = [];
  for (const scene of script.scenes) {
    const lines: string[] = [];
    collectLines(scene.segments, lines);
    blocks.push(`【${scene.id}】\n${lines.join('\n')}`);
  }
  return blocks.join('\n\n');
}

function collectLines(segments: ContentSegment[], out: string[]): void {
  for (const seg of segments) {
    if (seg.type === 'line') out.push(seg.text);
    else if (seg.type === 'branch') collectLines(seg.body, out);
  }
}

/** 结构化 JSON（最便于程序二次消费） */
export function toJSON(script: ContentScript): string {
  return JSON.stringify(script, null, 2);
}

// ============================================================
// 便捷包装：直接吃 SushiDocument
// ============================================================

export function exportSSML(doc: SushiDocument, opts: ContentLayerOptions = {}): string {
  return toSSML(exportContentLayer(doc, opts), { title: opts.title });
}

export function exportTerminal(doc: SushiDocument, opts: ContentLayerOptions = {}): string {
  return toTerminalScript(exportContentLayer(doc, opts), { title: opts.title });
}

export function exportJSON(doc: SushiDocument, opts: ContentLayerOptions = {}): string {
  return toJSON(exportContentLayer(doc, opts));
}

// ============================================================
// 内部工具
// ============================================================

/** mood → SSML prosody 提示（仅对朗读节奏/语调有意义，纯表现层但 TTS 友好） */
const MOOD_PROSODY: Record<string, { rate?: string; pitch?: string } | null> = {
  default: null,
  still: null,
  float: null,
  calm: { rate: '0.9', pitch: '-5%' },
  tense: { rate: '1.15', pitch: '+5%' },
  storm: { rate: '1.25', pitch: '+10%' },
};

/** 解析毫秒值：'60ms' → 60, '1200' → 1200, undefined → 0 */
function parseMs(value: string | undefined): number {
  if (!value || value === '0') return 0;
  const num = parseInt(value, 10);
  return isNaN(num) ? 0 : num;
}

/** XML 特殊字符转义 */
function escapeXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
