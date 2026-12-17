/**
 * 书籍项目（manifest + Markdown + 实体 YAML + 资源）→ Book
 *
 * 纯函数式：不接触文件系统与 DOM，可被构建插件、命令行检查与未来的编辑器共用。
 * error 级诊断意味着书籍无法成立（manifest 不可用、章节缺失）；
 * 其余问题都降级处理并以 warning 报告。
 */
import { parseDocument } from 'yaml';
import {
  BOOK_MODEL_VERSION,
  ENTITY_TYPES,
  THEME_NAMES,
  type Book,
  type Chapter,
  type ContentBlock,
  type Entity,
  type ImageNode,
  type Sound,
} from '../core/model/book';
import { flowText } from '../core/model/text';
import { isAssetPath } from '../core/model/urlPolicy';
import { createBlockIdFactory } from './blockId';
import type { Diagnostic, Report } from './diagnostics';
import { parseChapter } from './markdown';
import { dirName, joinPath, type BookSource } from './source';

export const MANIFEST_FILE = 'book.yaml';
const FORMAT_ID = 'enhanced-book';
const FORMAT_VERSION = '0.1';

export interface CompileResult {
  /** 存在 error 级诊断时为 null */
  book: Book | null;
  diagnostics: Diagnostic[];
  /** 书中实际引用到的资源，相对书籍根目录 */
  assets: string[];
}

type Mapping = Record<string, unknown>;

export function compileBook(source: BookSource): CompileResult {
  return new BookCompiler(source).compile();
}

class BookCompiler {
  private readonly source: BookSource;
  private readonly files: ReadonlySet<string>;
  private readonly diagnostics: Diagnostic[] = [];
  private readonly assets = new Set<string>();
  private readonly report: Report = (d) => this.diagnostics.push(d);

  constructor(source: BookSource) {
    this.source = source;
    this.files = source.files();
  }

  compile(): CompileResult {
    const book = this.book();
    const failed = this.diagnostics.some((d) => d.severity === 'error');
    return {
      book: failed ? null : book,
      diagnostics: this.diagnostics,
      assets: [...this.assets].sort(),
    };
  }

  private book(): Book | null {
    const manifest = this.yamlFile(MANIFEST_FILE, 'error');
    if (!manifest) return null;

    if (manifest.format !== FORMAT_ID) {
      this.error(MANIFEST_FILE, 'manifest-format', `format 必须是 ${FORMAT_ID}`);
    }
    if (String(manifest.formatVersion) !== FORMAT_VERSION) {
      this.error(MANIFEST_FILE, 'manifest-version', `不支持的 formatVersion，当前支持 ${FORMAT_VERSION}`);
    }

    const meta = asMapping(manifest.book) ?? {};
    const reading = asMapping(manifest.reading) ?? {};
    const required = (key: string): string => {
      const value = asText(meta[key]);
      if (!value) this.error(MANIFEST_FILE, 'manifest-field', `缺少 book.${key}`);
      return value ?? '';
    };

    const defaultTheme = THEME_NAMES.find((name) => name === reading.defaultTheme) ?? null;
    if (reading.defaultTheme !== undefined && !defaultTheme) {
      this.warn(MANIFEST_FILE, 'unknown-theme', `未知主题，可用：${THEME_NAMES.join('、')}`);
    }

    const sounds = this.sounds(manifest.sounds);
    const entities = this.entities();
    return {
      modelVersion: BOOK_MODEL_VERSION,
      id: required('id'),
      version: asText(meta.version) ?? '0.0.0',
      title: required('title'),
      author: asText(meta.author),
      description: asText(meta.description),
      language: required('language'),
      defaultTheme,
      chapters: this.chapters(manifest.chapters, entities, sounds),
      entities,
      sounds,
    };
  }

  // -------------------------------------------------------------- 章节

  private chapters(
    value: unknown,
    entities: Record<string, Entity>,
    sounds: Record<string, Sound>
  ): Chapter[] {
    const entries: Array<{ id: string; title: string | null; path: string }> = [];
    const seen = new Set<string>();

    for (const [index, item] of asList(value).entries()) {
      const entry = asMapping(item) ?? {};
      const id = asText(entry.id);
      const sourcePath = asText(entry.source);
      const label = `chapters[${index}]`;
      if (!id || !/^[A-Za-z0-9][\w.-]*$/.test(id)) {
        this.error(MANIFEST_FILE, 'chapter-id', `${label}.id 缺失，或含有字母、数字、-、_、. 以外的字符`);
        continue;
      }
      if (seen.has(id)) {
        this.error(MANIFEST_FILE, 'chapter-id', `重复的章节 ID：${id}`);
        continue;
      }
      seen.add(id);
      const path = sourcePath ? joinPath('', sourcePath) : null;
      if (!path || !this.files.has(path)) {
        this.error(MANIFEST_FILE, 'missing-chapter', `找不到章节文件：${sourcePath ?? `${label}.source 未填写`}`);
        continue;
      }
      entries.push({ id, title: asText(entry.title), path });
    }
    if (entries.length === 0) {
      this.error(MANIFEST_FILE, 'no-chapters', 'chapters 中没有可用章节');
    }

    const byPath = new Map(entries.map((entry) => [entry.path, entry.id]));
    return entries.map(({ id, title, path }) => {
      const dir = dirName(path);
      const blocks = parseChapter(this.source.readText(path), {
        file: path,
        hasEntity: (entityId) => Object.hasOwn(entities, entityId),
        hasSound: (soundId) => Object.hasOwn(sounds, soundId),
        resolveChapter: (url) => {
          const hash = /^#\/?([\w.-]+)$/.exec(url);
          if (hash) return seen.has(hash[1]) ? hash[1] : null;
          const target = joinPath(dir, safeDecode(url));
          return (target && byPath.get(target)) ?? null;
        },
        resolveImage: (url, at) => this.image(url, dir, at),
        report: this.report,
      });
      return this.withTitle(id, title, path, blocks);
    });
  }

  /** 保证每章以 depth 1 标题开头；正文已有标题时不重复生成。 */
  private withTitle(id: string, title: string | null, path: string, blocks: ContentBlock[]): Chapter {
    const first = blocks[0];
    if (first?.type === 'heading' && first.depth === 1) {
      return { id, title: title ?? flowText(first), source: path, blocks };
    }
    const heading = title ?? id;
    if (!title) this.warn(path, 'missing-title', '章节既没有 manifest 标题，也没有一级标题');
    const block: ContentBlock = {
      type: 'heading',
      depth: 1,
      children: [{ type: 'text', value: heading }],
      id: `title-${createBlockIdFactory()('heading', heading)}`,
      line: 1,
    };
    return { id, title: heading, source: path, blocks: [block, ...blocks] };
  }

  // -------------------------------------------------------------- 知识条目

  private entities(): Record<string, Entity> {
    const entities: Record<string, Entity> = {};
    const files = [...this.files].filter((f) => /^entities\/.+\.ya?ml$/.test(f)).sort();
    const fileOf = new Map<string, string>();

    for (const file of files) {
      const data = this.yamlFile(file, 'warning');
      if (!data) continue;
      const id = asText(data.id);
      const name = asText(data.name);
      const type = ENTITY_TYPES.find((t) => t === data.type);
      if (!id || !name || !type) {
        this.warn(file, 'entity-field', `条目需要 id、name 与 type（${ENTITY_TYPES.join(' / ')}），已跳过`);
        continue;
      }
      if (Object.hasOwn(entities, id)) {
        this.warn(file, 'duplicate-entity', `重复的条目 ID：${id}，保留 ${fileOf.get(id)}`);
        continue;
      }
      const summary = asText(data.summary) ?? '';
      if (!summary) this.warn(file, 'entity-summary', `条目 ${id} 没有简介`);
      fileOf.set(id, file);
      entities[id] = {
        id,
        type,
        name,
        aliases: asList(data.aliases).map(asText).filter((a) => a !== null),
        summary,
        facts: asList(data.facts).flatMap((item) => {
          const label = asText(asMapping(item)?.label);
          const value = asText(asMapping(item)?.value);
          return label && value ? [{ label, value }] : [];
        }),
        relations: asList(data.relations).flatMap((item) => {
          const targetId = asText(asMapping(item)?.target);
          return targetId ? [{ targetId, label: asText(asMapping(item)?.label) ?? '' }] : [];
        }),
        portrait: this.portrait(data, name, file),
      };
    }

    const names = new Map<string, string>();
    for (const entity of Object.values(entities)) {
      const file = fileOf.get(entity.id)!;
      entity.relations = entity.relations.filter(({ targetId }) => {
        if (Object.hasOwn(entities, targetId)) return true;
        this.warn(file, 'missing-entity', `关联的条目不存在：${targetId}`);
        return false;
      });
      for (const name of [entity.name, ...entity.aliases]) {
        const owner = names.get(name);
        if (owner && owner !== entity.id) {
          this.warn(file, 'ambiguous-alias', `“${name}”同时属于 ${owner} 与 ${entity.id}`);
        }
        names.set(name, entity.id);
      }
    }
    return entities;
  }

  private portrait(data: Mapping, name: string, file: string): ImageNode | null {
    const path = asText(data.portrait);
    if (!path) return null;
    const image = this.image(path, '', { file });
    return image && { type: 'image', alt: asText(data.portraitAlt) ?? name, caption: null, ...image };
  }

  // -------------------------------------------------------------- 资源

  private sounds(value: unknown): Record<string, Sound> {
    const sounds: Record<string, Sound> = {};
    for (const [id, item] of Object.entries(asMapping(value) ?? {})) {
      const path = asText(asMapping(item)?.source);
      const resolved = path ? joinPath('', path) : null;
      if (!resolved || !isAssetPath(resolved, 'audio') || !this.files.has(resolved)) {
        this.warn(MANIFEST_FILE, 'missing-asset', `音效 ${id} 的文件不存在或类型不受支持：${path ?? '未填写'}`);
        continue;
      }
      this.assets.add(resolved);
      sounds[id] = { src: resolved };
    }
    return sounds;
  }

  private image(
    url: string,
    dir: string,
    at: Pick<Diagnostic, 'file' | 'line' | 'column'>
  ): { src: string; width: number | null; height: number | null } | null {
    const decoded = safeDecode(url);
    // 优先按 Markdown 惯例相对章节文件解析，其次允许从书籍根目录写起
    const candidates = [joinPath(dir, decoded), joinPath('', decoded)];
    const src = candidates.find((p) => p !== null && isAssetPath(p, 'image') && this.files.has(p));
    if (!src) {
      this.report({
        severity: 'warning',
        code: 'missing-asset',
        message: `图片不可用：${url || '(空)'}。只支持书籍 assets/ 目录内的图片，阅读时显示替代文字`,
        ...at,
      });
      return null;
    }
    this.assets.add(src);
    const size = this.source.imageSize(src);
    return { src, width: size?.width ?? null, height: size?.height ?? null };
  }

  // -------------------------------------------------------------- 工具

  private yamlFile(file: string, severity: Diagnostic['severity']): Mapping | null {
    if (!this.files.has(file)) {
      this.report({ severity, code: 'missing-file', message: '文件不存在', file });
      return null;
    }
    const document = parseDocument(this.source.readText(file), { prettyErrors: true });
    const problem = document.errors[0];
    if (problem) {
      const line = problem.linePos?.[0].line;
      this.report({ severity, code: 'invalid-yaml', message: problem.message.split('\n')[0], file, line });
      return null;
    }
    const data = asMapping(document.toJS());
    if (!data) this.report({ severity, code: 'invalid-yaml', message: '顶层必须是键值映射', file });
    return data;
  }

  private error(file: string, code: string, message: string): void {
    this.report({ severity: 'error', code, message, file });
  }
  private warn(file: string, code: string, message: string): void {
    this.report({ severity: 'warning', code, message, file });
  }
}

function asMapping(value: unknown): Mapping | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Mapping) : null;
}
function asList(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}
function asText(value: unknown): string | null {
  if (typeof value === 'number') return String(value);
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : null;
}
function safeDecode(url: string): string {
  try {
    return decodeURIComponent(url);
  } catch {
    return url;
  }
}
