/**
 * 检查书籍项目：npm run book:check -- [目录…] [--json] [--strict]
 * 退出码：有 error 为 1；--strict 时有 warning 也为 1。
 */
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { compileBook, MANIFEST_FILE } from '../src/compiler/compileBook';
import { formatDiagnostic } from '../src/compiler/diagnostics';
import { flowText } from '../src/core/model/text';
import { createNodeSource } from './node-source';

const args = process.argv.slice(2);
const flags = new Set(args.filter((a) => a.startsWith('--')));
const explicit = args.filter((a) => !a.startsWith('--'));
const dirs = explicit.length
  ? explicit
  : readdirSync('books', { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => join('books', d.name));

const reports = dirs.map((dir) => {
  if (!existsSync(join(dir, MANIFEST_FILE))) {
    return {
      dir,
      summary: null,
      diagnostics: [
        { severity: 'error' as const, code: 'missing-file', message: '文件不存在', file: MANIFEST_FILE },
      ],
    };
  }
  const { book, diagnostics, assets } = compileBook(createNodeSource(dir));
  const summary = book && {
    title: book.title,
    chapters: book.chapters.length,
    characters: book.chapters
      .flatMap((c) => c.blocks)
      .reduce((sum, block) => sum + Array.from(flowText(block)).length, 0),
    entities: Object.keys(book.entities).length,
    assets: assets.length,
  };
  return { dir, summary, diagnostics };
});

if (flags.has('--json')) {
  console.log(JSON.stringify(reports, null, 2));
} else {
  for (const { dir, summary, diagnostics } of reports) {
    console.log(dir);
    if (summary) {
      console.log(
        `  《${summary.title}》 ${summary.chapters} 章，${summary.characters} 字，` +
          `${summary.entities} 个知识条目，${summary.assets} 个资源`
      );
    }
    diagnostics.forEach((d) => console.log(`  ${formatDiagnostic(d)}`));
    if (diagnostics.length === 0) console.log('  没有发现问题');
  }
}

const worst = reports.flatMap((r) => r.diagnostics).map((d) => d.severity);
if (worst.includes('error') || (flags.has('--strict') && worst.length > 0)) process.exit(1);
