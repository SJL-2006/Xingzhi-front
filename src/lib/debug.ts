// 开发期调试日志：只允许在此处使用，且截断 200 字符（守则 3.3）。
// 禁止打印心电 samples / 血糖序列等健康数据原文。
const DEBUG_ENABLED = import.meta.env.VITE_DEBUG === 'true';

export function debugLog(label: string, value: unknown): void {
  if (!DEBUG_ENABLED) return;
  let text: string;
  try {
    text = typeof value === 'string' ? value : JSON.stringify(value);
  } catch {
    text = String(value);
  }
  // eslint-disable-next-line no-console
  console.log('[debug]', label, text.slice(0, 200));
}
