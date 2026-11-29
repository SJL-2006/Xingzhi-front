// Chart.js 用 canvas 绘制，无法解析 CSS 变量字符串，需读取计算值；
// 这里的 fallback 与 styles/tokens.css 保持一致。
const FALLBACK: Record<string, string> = {
  '--risk-high': '#d93026',
  '--risk-medium': '#e8a33d',
  '--risk-low': '#2f9e62',
  '--risk-none': '#8c8c8c',
  '--text-primary': '#1f2329',
  '--text-secondary': '#64706b',
  '--border': '#e3ece8',
  '--focus': '#2a7f66',
};

export function cssVar(name: string): string {
  if (typeof window === 'undefined') return FALLBACK[name] ?? '#1f2329';
  const value = window.getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || FALLBACK[name] || '#1f2329';
}

export function withAlpha(hex: string, alpha: number): string {
  const normalized = hex.replace('#', '');
  if (normalized.length !== 6) return hex;
  const r = Number.parseInt(normalized.slice(0, 2), 16);
  const g = Number.parseInt(normalized.slice(2, 4), 16);
  const b = Number.parseInt(normalized.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
