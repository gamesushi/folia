/**
 * 内容层零渲染导出 CLI
 *
 * 用法：
 *   npx tsx scripts/export-content.ts <故事.sushi> [--format ssml|terminal|json|all] [--out <文件>] [--title <标题>]
 *
 * 示例：
 *   npx tsx scripts/export-content.ts src/stories/yueluowa.sushi --format ssml --out yueluowa.ssml
 *   npx tsx scripts/export-content.ts src/stories/yueluowa.sushi --format terminal
 *
 * 完全零渲染：只走 SushiML 解析 + 内容层线性化，不加载任何渲染器 / DOM。
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { parseSushiML } from '../src/sushiml/parser';
import {
  exportContentLayer,
  toSSML,
  toTerminalScript,
  toJSON,
} from '../src/sushiml/export';

interface CliArgs {
  input?: string;
  format: 'ssml' | 'terminal' | 'json' | 'all';
  out?: string;
  title?: string;
}

function parseArgs(argv: string[]): CliArgs {
  const args: CliArgs = { format: 'ssml' };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--format') args.format = (argv[++i] as CliArgs['format']) ?? 'ssml';
    else if (a === '--out') args.out = argv[++i];
    else if (a === '--title') args.title = argv[++i];
    else if (!a.startsWith('--')) args.input = a;
  }
  return args;
}

function main(): void {
  const args = parseArgs(process.argv.slice(2));
  if (!args.input) {
    console.error('用法: npx tsx scripts/export-content.ts <故事.sushi> [--format ssml|terminal|json|all] [--out <文件>] [--title <标题>]');
    process.exit(1);
  }

  let source: string;
  try {
    source = readFileSync(args.input, 'utf8');
  } catch (e) {
    console.error(`无法读取文件 ${args.input}:`, e instanceof Error ? e.message : e);
    process.exit(1);
    return;
  }

  const doc = parseSushiML(source);
  const script = exportContentLayer(doc, { title: args.title });

  const outputs: Array<[string, string]> = [];
  switch (args.format) {
    case 'ssml':
      outputs.push(['.ssml', toSSML(script)]);
      break;
    case 'terminal':
      outputs.push(['.txt', toTerminalScript(script)]);
      break;
    case 'json':
      outputs.push(['.json', toJSON(script)]);
      break;
    case 'all':
      outputs.push(['.ssml', toSSML(script)]);
      outputs.push(['.txt', toTerminalScript(script)]);
      outputs.push(['.json', toJSON(script)]);
      break;
  }

  for (const [ext, content] of outputs) {
    if (args.out) {
      const path = args.out.endsWith(ext) ? args.out : `${args.out}${ext}`;
      writeFileSync(path, content, 'utf8');
      console.error(`已写出 ${path}（${content.length} 字节，${script.scenes.length} 个场景）`);
    } else {
      process.stdout.write(content + '\n');
    }
  }
}

main();
