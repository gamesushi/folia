export type Severity = 'error' | 'warning';

export interface Diagnostic {
  severity: Severity;
  /** 稳定的机器可读代码，供 CLI / Agent 使用 */
  code: string;
  message: string;
  /** 相对书籍根目录的路径 */
  file: string;
  line?: number;
  column?: number;
}

export type Report = (diagnostic: Diagnostic) => void;

export function formatDiagnostic(d: Diagnostic): string {
  const place = d.line ? `${d.file}:${d.line}${d.column ? `:${d.column}` : ''}` : d.file;
  return `${d.severity === 'error' ? '错误' : '警告'} ${place} ${d.message} [${d.code}]`;
}
