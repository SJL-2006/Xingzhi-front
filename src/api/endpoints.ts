// 全站唯一的 URL 出处（守则 6.1）。业务代码禁止出现裸 '/api'、'/django' 字符串。
//
// 两代路由与 nginx 剥前缀规则见接口文档 1.3：
// - 旧线 FastAPI 路由本身不带 /api，浏览器 URL 为 /api/auth/me；
// - 新线 FastAPI 路由本身带 /api，nginx 未打保留前缀补丁时浏览器需写成 /api/api/xxx。
//
// 补丁上线后：把 VITE_MODERN_PATCHED 改为 'true'（或改这里默认值），
// 新线 URL 自动变成 FastAPI 原始路由，无需改任何业务代码。

export const DJANGO_PREFIX = '/django';

const LEGACY_PREFIX = '/api';
const MODERN_PATCHED = import.meta.env.VITE_MODERN_PATCHED === 'true';

/** 新线：入参是 FastAPI 原始路由（含 /api），由补丁开关决定浏览器最终路径。 */
const modern = (fastApiRoute: string): string =>
  MODERN_PATCHED ? fastApiRoute : '/api' + fastApiRoute;

export const EP = {
  // 认证（旧线）
  login: LEGACY_PREFIX + '/auth/login',
  register: LEGACY_PREFIX + '/auth/register',
  logout: LEGACY_PREFIX + '/auth/logout',
  me: LEGACY_PREFIX + '/auth/me',
  // 血糖旧线
  glucoseInput: LEGACY_PREFIX + '/input_glucose',
  glucoseHistory: LEGACY_PREFIX + '/glucose_history',
  glucosePredict: LEGACY_PREFIX + '/predict',
  glucoseExplain: LEGACY_PREFIX + '/explain',
  glucoseReset: LEGACY_PREFIX + '/reset',
  // 心电（新线）
  ecgUpload: modern('/api/ecg/upload'),
  ecgDetail: (id: number | string) => modern('/api/ecg/' + id),
  ecgWaveform: (id: number | string) => modern('/api/ecg/' + id + '/waveform'),
  ecgAnalyze: (id: number | string) => modern('/api/ecg/' + id + '/analyze'),
  ecgBaseline: (id: number | string) => modern('/api/ecg/' + id + '/baseline'),
  // 30 分钟风险（新线）
  riskAssess: modern('/api/risk/assess'),
  riskCurrent: modern('/api/risk/current'),
  riskHistory: (hours: number) => modern('/api/risk/history') + '?hours=' + hours,
  riskConfig: modern('/api/risk/config'),
  riskProfile: modern('/api/risk/profile'),
  // 复核（新线）
  recheckTasks: modern('/api/recheck/tasks'),
  recheckDone: (id: number | string) => modern('/api/recheck/' + id + '/done'),
  // 智能助手（新线，SSE 流式）
  assistantStatus: modern('/api/assistant/status'),
  assistantChat: modern('/api/assistant/chat'),
  // 机构（新线）
  orgRiskBoard: modern('/api/org/risk-board'),
  // Django 兼容层
  alertsList: DJANGO_PREFIX + '/api/alerts/list/',
  alertsRead: DJANGO_PREFIX + '/api/alerts/read/',
  alertsSettings: DJANGO_PREFIX + '/api/alerts/settings/',
  feedback: DJANGO_PREFIX + '/api/feedback/',
  exportCsv: DJANGO_PREFIX + '/api/records/export/',
  orgOverview: DJANGO_PREFIX + '/api/org/overview/',
  // 触发 csrftoken 下发（Django 页面，ensure_csrf_cookie）
  csrfPrime: DJANGO_PREFIX + '/login/',
} as const;
