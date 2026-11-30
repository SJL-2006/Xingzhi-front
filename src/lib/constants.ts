// 枚举中文与语义色统一在此（守则 5.2 / 8.1）。组件不得写 level === 'high' ? '#d93026'。
import type {
  Action,
  AlertCategory,
  AlertLevel,
  Channel,
  EcgConclusion,
  EcgStatus,
  EvidenceLevel,
  FeedbackKind,
  GlucoseRisk,
  Level,
  ModelStatus,
} from '@/types/api';

export const LEVEL_TEXT: Record<Level, string> = {
  high: '高风险',
  medium: '中风险',
  low: '低风险',
  unassessed: '未评估',
};

/** 返回 CSS 变量名，组件通过 style={{ color: LEVEL_COLOR[level] }} 使用。 */
export const LEVEL_COLOR: Record<Level, string> = {
  high: 'var(--risk-high)',
  medium: 'var(--risk-medium)',
  low: 'var(--risk-low)',
  unassessed: 'var(--risk-none)',
};

export const LEVEL_OPTIONS: Level[] = ['high', 'medium', 'low', 'unassessed'];

export const ACTION_TEXT: Record<Action, string> = {
  init: '首次定级',
  escalate: '升级',
  downgrade: '降级',
  hold: '维持',
  reassess: '强制重评',
};

export const CHANNELS_TEXT: Record<Channel, string> = {
  inapp: '站内提醒',
  email: '邮件',
  sms: '短信',
  org: '机构端',
  family: '家属',
};

export const EVIDENCE_TEXT: Record<EvidenceLevel, string> = {
  strong: '证据充分',
  weak: '证据较弱',
  insufficient: '证据不足',
};

export const MODEL_STATUS_TEXT: Record<ModelStatus, string> = {
  prior_uncalibrated: '模型未校准，仅用于筛查排序',
  trained: '模型已训练',
};

export const QUALITY_FLAG_TEXT: Record<string, string> = {
  flatline: '信号近乎平线',
  electrode_off: '电极可能脱落',
  saturation: '幅值饱和削顶',
  baseline_wander: '基线漂移严重',
  high_noise: '噪声过大',
  too_short: '波形过短',
  low_rpeak_quality: 'R 峰识别不稳定',
};

export const CONCLUSION_TEXT: Record<EcgConclusion, string> = {
  normal: '未见明显节律异常',
  inconclusive: '无法判断',
  suspected_af: '疑似节律不规整（建议医生判读）',
};

export const CONCLUSION_COLOR: Record<EcgConclusion, string> = {
  normal: 'var(--risk-low)',
  inconclusive: 'var(--risk-none)',
  suspected_af: 'var(--risk-high)',
};

export const ECG_STATUS_TEXT: Record<EcgStatus, string> = {
  rejected: '质量不合格',
  analyzed: '已分析',
  failed: '分析失败',
};

export const ECG_SOURCE_TEXT: Record<'device' | 'manual' | 'demo', string> = {
  device: '手持设备',
  manual: '手工导入',
  demo: '演示数据',
};

export const RED_FLAG_TEXT: Record<string, string> = {
  syncope: '晕厥或黑矇',
  chest_pain: '胸痛',
  dyspnea_rest: '静息呼吸困难',
  palpitations_hours: '持续心悸数小时',
  hypotension_symptomatic: '低血压伴症状',
};

export const WEAK_EVIDENCE_TEXT: Record<string, string> = {
  irregular_pulse: '心率不规则',
  nocturnal_desaturation: '夜间血氧下降',
};

export const RULES_TEXT: Record<string, string> = {
  ecg_suspected_af: '心电筛查疑似节律不规整',
  red_flag: '存在红旗症状',
  p30_high_with_clinical_risk: 'p30 达高风险阈值且合并临床风险',
  p30_medium: 'p30 达中风险阈值',
  weak_evidence: '存在弱证据',
  cha_with_diabetes_burden: '糖尿病病程与血糖负担',
  low_default: '未命中风险规则',
  fallback_medium: '证据不足，保守按中风险处理',
};

export const ALERT_CATEGORY_TEXT: Record<AlertCategory, string> = {
  glucose: '血糖',
  af_risk: '心血管风险',
};

export const ALERT_LEVEL_TEXT: Record<AlertLevel, string> = {
  HIGH: '高',
  MEDIUM: '中',
  LOW: '低',
};

export const FEEDBACK_KIND_TEXT: Record<FeedbackKind, string> = {
  effect: '效果',
  symptom: '症状',
  followup: '随访',
  other: '其他',
};

export const FEEDBACK_KIND_OPTIONS: FeedbackKind[] = ['effect', 'symptom', 'followup', 'other'];

export const GLUCOSE_RISK_TEXT: Record<GlucoseRisk, string> = {
  HIGH: '高',
  MEDIUM: '中',
  LOW: '低',
};

/** 患者端展示用参考目标范围（mmol/L），不是模型阈值。 */
export const GLUCOSE_TARGET_LOW = 3.9;
export const GLUCOSE_TARGET_HIGH = 10.0;

/** 血糖风险 → 等级色（复用风险色 token）。 */
export const GLUCOSE_RISK_COLOR: Record<GlucoseRisk, string> = {
  HIGH: 'var(--risk-high)',
  MEDIUM: 'var(--risk-medium)',
  LOW: 'var(--risk-low)',
};
