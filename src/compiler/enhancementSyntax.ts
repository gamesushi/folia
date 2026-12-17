/**
 * 增强语法：`[显示文字]{key="value" …}`
 *
 * 作为 micromark 的 text construct 实现，而不是在 Markdown 之前或之后做正则替换。
 * 因此转义（`\[`）、行内代码、嵌套强调、链接优先级都由同一个分词器裁决，
 * 与 CommonMark 规则保持一致。
 *
 * 触发条件刻意收窄：`]` 之后必须紧跟 `{`，其内（可有空格）以 ASCII 字母开头，
 * 并在同一行内以 `}` 结束。不满足时完全按普通 Markdown 处理。
 */
import type { Extension as FromMarkdownExtension } from 'mdast-util-from-markdown';
import type {
  Construct,
  Event,
  Extension,
  Resolver,
  State,
  Token,
  Tokenizer,
  TokenizeContext,
} from 'micromark-util-types';
import type { Parent, PhrasingContent } from 'mdast';

/** mdast 节点：raw 为包含花括号的原始属性文本 */
export interface EnhancementMdast extends Parent {
  type: 'enhancement';
  raw: string;
  children: PhrasingContent[];
}

declare module 'mdast' {
  interface PhrasingContentMap {
    enhancement: EnhancementMdast;
  }
  interface RootContentMap {
    enhancement: EnhancementMdast;
  }
}

declare module 'micromark-util-types' {
  interface TokenTypeMap {
    enhancement: 'enhancement';
    enhancementLabel: 'enhancementLabel';
    enhancementLabelEnd: 'enhancementLabelEnd';
    enhancementMarker: 'enhancementMarker';
    enhancementText: 'enhancementText';
    enhancementAttributes: 'enhancementAttributes';
  }
}

const RIGHT_BRACKET = 93;
const LEFT_BRACE = 123;
const RIGHT_BRACE = 125;
const QUOTE = 34;
const APOSTROPHE = 39;

const isLineEndingOrEof = (code: number | null): boolean => code === null || code < -2;
const isSpace = (code: number | null): boolean => code === -2 || code === -1 || code === 32;
const isLetter = (code: number | null): boolean =>
  code !== null && ((code >= 65 && code <= 90) || (code >= 97 && code <= 122));

const tokenize: Tokenizer = function (this: TokenizeContext, effects, ok, nok) {
  // 与 CommonMark 的 labelEnd 共用同一组 `[` 记录，但只读取、成功后才消费
  const starts = (this._labelStarts ?? []).filter((token) => !token._balanced);
  const opening: Token | undefined = starts[starts.length - 1];
  let quote: number | null = null;

  const start: State = (code) => {
    if (!opening || opening.type !== 'labelLink') return nok(code);
    effects.enter('enhancementLabelEnd');
    effects.enter('enhancementMarker');
    effects.consume(code);
    effects.exit('enhancementMarker');
    effects.exit('enhancementLabelEnd');
    return open;
  };

  const open: State = (code) => {
    if (code !== LEFT_BRACE) return nok(code);
    effects.enter('enhancementAttributes');
    effects.consume(code);
    return first;
  };

  const first: State = (code) => {
    if (isSpace(code)) {
      effects.consume(code);
      return first;
    }
    return isLetter(code) ? inside(code) : nok(code);
  };

  const inside: State = (code) => {
    if (isLineEndingOrEof(code)) return nok(code);
    if (quote === null && code === RIGHT_BRACE) {
      effects.consume(code);
      effects.exit('enhancementAttributes');
      return done;
    }
    if (quote !== null ? code === quote : code === QUOTE || code === APOSTROPHE) {
      quote = quote === null ? code : null;
    }
    effects.consume(code);
    return inside;
  };

  const done: State = (code) => {
    const all = this._labelStarts!;
    all.splice(all.indexOf(opening!), 1);
    return ok(code);
  };

  return start;
};

/** 把 `[` … `]{…}` 之间的事件重组为一个 enhancement 节点 */
const resolveTo: Resolver = (events, context) => {
  let close = events.length - 1;
  while (!(events[close][0] === 'enter' && events[close][1].type === 'enhancementLabelEnd')) close--;
  let open = close - 1;
  while (
    !(
      events[open][0] === 'enter' &&
      events[open][1].type === 'labelLink' &&
      !events[open][1]._balanced
    )
  ) {
    open--;
  }

  // labelLink 占 4 个事件：enter labelLink / enter marker / exit marker / exit labelLink
  const contentStart = open + 4;
  const token = (type: keyof import('micromark-util-types').TokenTypeMap, from: Token, to: Token): Token => ({
    type,
    start: { ...from.start },
    end: { ...to.end },
  });
  const last = events[events.length - 1][1];
  const group = token('enhancement', events[open][1], last);
  const text: Token = {
    type: 'enhancementText',
    start: { ...events[open][1].end },
    end: { ...events[close][1].start },
  };

  // 让标签内部的强调等自行配对，不与外部互相影响
  let inner: Event[] = events.slice(contentStart, close);
  const called: Resolver[] = [];
  for (const construct of context.parser.constructs.insideSpan.null ?? []) {
    const { resolveAll } = construct;
    if (resolveAll && !called.includes(resolveAll)) {
      inner = resolveAll(inner, context);
      called.push(resolveAll);
    }
  }

  const replacement: Event[] = [
    ['enter', group, context],
    ['enter', text, context],
    ...inner,
    ['exit', text, context],
    ...events.slice(close),
    ['exit', group, context],
  ];
  // 必须原地修改：外层分词器持有同一个数组的引用
  events.length = open;
  for (const event of replacement) events.push(event);
  return events;
};

const construct: Construct = { name: 'enhancement', tokenize, resolveTo };

export function enhancementSyntax(): Extension {
  return { text: { [RIGHT_BRACKET]: construct } };
}

export function enhancementFromMarkdown(): FromMarkdownExtension {
  return {
    enter: {
      enhancement(token) {
        this.enter({ type: 'enhancement', raw: '', children: [] }, token);
      },
    },
    exit: {
      enhancementAttributes(token) {
        const node = this.stack[this.stack.length - 1] as EnhancementMdast;
        node.raw = this.sliceSerialize(token);
      },
      enhancement(token) {
        this.exit(token);
      },
    },
  };
}

// ---------------------------------------------------------------- 属性解析

export interface ParsedAttributes {
  attributes: Map<string, string>;
  errors: string[];
}

/** 解析 `{key="value" key2='value'}`。出错时返回错误说明，由调用方决定降级方式。 */
export function parseAttributes(raw: string): ParsedAttributes {
  const body = raw.slice(1, -1);
  const attributes = new Map<string, string>();
  const errors: string[] = [];
  const pattern = /\s*([A-Za-z][\w-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')(?=\s|$)/y;
  let index = 0;

  while (body.slice(index).trim() !== '') {
    pattern.lastIndex = index;
    const match = pattern.exec(body);
    if (!match) {
      const rest = body.slice(index).trim();
      errors.push(
        /[“”‘’]/.test(rest)
          ? `属性值必须使用英文直引号，而不是中文引号：${rest}`
          : `无法解析的属性：${rest}`
      );
      break;
    }
    const key = match[1];
    if (attributes.has(key)) errors.push(`重复的属性 ${key}`);
    else attributes.set(key, (match[2] ?? match[3]).trim());
    index = pattern.lastIndex;
  }
  return { attributes, errors };
}
