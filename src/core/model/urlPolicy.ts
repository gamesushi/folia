/**
 * URL 与资源路径白名单。编译期与渲染期各检查一次：
 * 渲染期的检查防的是被替换或手工构造的 book.json。
 */

const EXTERNAL_PROTOCOLS = new Set(['http:', 'https:', 'mailto:']);

/** 返回可安全用于 href 的绝对地址；不允许的协议或相对地址返回 null。 */
export function safeExternalHref(raw: string): string | null {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  return EXTERNAL_PROTOCOLS.has(url.protocol) ? url.href : null;
}

const ASSET_EXTENSIONS = {
  image: ['.svg', '.png', '.jpg', '.jpeg', '.webp', '.avif', '.gif'],
  audio: ['.mp3', '.ogg', '.wav', '.m4a'],
} as const;

/**
 * 书内资源必须位于 assets/ 之下，且扩展名在白名单内。
 * 传入的路径应已规范化；含有 `..`、反斜杠、查询串等一律拒绝。
 */
export function isAssetPath(path: string, kind: keyof typeof ASSET_EXTENSIONS): boolean {
  if (!path.startsWith('assets/') || /[\\?#:%]|\/\/|[\u0000-\u001f]/.test(path)) return false;
  if (path.split('/').some((part) => part === '..' || part === '.' || part === '')) return false;
  const lower = path.toLowerCase();
  return ASSET_EXTENSIONS[kind].some((ext) => lower.endsWith(ext));
}
