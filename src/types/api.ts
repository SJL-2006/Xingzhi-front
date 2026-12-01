// 与接口文档第 13.1 节对齐的契约类型。字段名一律来自文档/源码，禁止臆造（守则 15.2）。

export type Level = 'low' | 'medium' | 'high' | 'unassessed';
export type Action = 'init' | 'escalate' | 'downgrade' | 'hold' | 'reassess';
export type EvidenceLevel = 'strong' | 'weak' | 'insufficient';
export type ModelStatus = 'prior_uncalibrated' | 'trained';
export type EcgConclusion = 'normal' | 'inconclusive' | 'suspected_af';
export type EcgStatus = 'rejected' | 'analyzed' | 'failed';
export type Channel = 'inapp' | 'email' | 'sms' | 'org' | 'family';

export interface PublicUser {
  id: number;
  username: string;
  is_staff: boolean;
  is_superuser: boolean;
}

export interface Attribution {
  feature: string;
  label: string;
  value: number;
  contribution: number;
  direction: 'increase' | 'decrease';
}

export interface LevelState {
  level: Level;
  level_text: string;
  previous_level?: Level | null;
  action?: Action;
  reasons?: string[];
  rules_fired?: string[];
  note?: string;
  next_recheck_at?: string | null;
  task_id?: number | null;
  channels?: Channel[];
  alert_id?: number | null;
}

export interface CurrentTaskRef {
  id: number;
  due_at: string;
  level: Level;
  channels: Channel[];
}

export interface CurrentBaselineRef {
  version: number;
  created_at: string;
  valid_until: string;
}

export interface CurrentState {
  level: Level;
  level_text: string;
  set_at: string | null;
  reason: string | null;
  next_recheck_at: string | null;
  p30: number | null;
  ci: [number, number] | null;
  evidence_level: EvidenceLevel | null;
  attributions: Attribution[] | null;
  model_status: ModelStatus | null;
  assessed_at: string | null;
  task: CurrentTaskRef | null;
  baseline: CurrentBaselineRef | null;
}

export interface QualityInfo {
  score: number;
  flags: string[];
  ok: boolean;
}

export interface HrvMetrics {
  count: number;
  mean_hr: number;
  sdnn_ms: number;
  rmssd_ms: number;
  pnn50: number;
  rr_cv: number;
  irregular_beat_ratio: number;
}

export interface BaselineComparison {
  available: boolean;
  conclusion: 'normal' | 'changed' | 'inconclusive';
  confidence: number;
  rr_deviation: number | null;
  morph_similarity: number | null;
  message: string;
}

export interface EcgBaseline {
  version: number;
  rr_cv?: number;
  mean_hr?: number;
  valid_until: string;
}

export interface EcgUploadResult {
  ok: boolean;
  status: EcgStatus;
  record_id: number | null;
  conclusion: EcgConclusion;
  conclusion_text: string;
  quality: QualityInfo;
  af_probability: number | null;
  heart_rate: number | null;
  message: string;
  hv: HrvMetrics | null;
  baseline_comparison: BaselineComparison;
  model_status: string;
  algorithm_version: string;
  disclaimer: string;
  level?: LevelState;
  baseline?: EcgBaseline | null;
}

export interface GlucoseStats {
  available: boolean;
  count: number;
  mean_30: number | null;
  mean_60: number | null;
  mean_180: number | null;
  slope_30: number | null;
  cv: number | null;
  tir: number | null;
  hypo_count: number;
  night_flag: number;
  completeness: number;
}

export interface RiskConfig {
  low_interval_days: number;
  low_interval_options: number[];
  medium_per_day: number;
  medium_min_interval_hours: number;
  /** 后端目前只下发「每天次数 + 最小间隔」，不保证有具体时刻；缺失时前端兜底。 */
  medium_times?: string[];
  p30_high: number;
  p30_medium: number;
  downgrade_residency_hours: number;
  escalation_confirmations: number;
  max_same_level_days: number;
  daily_alert_cap: number;
  pierce_dnd_level: string;
  notify_family_on_high: boolean;
  notify_org_on_high: boolean;
}

export interface RiskAssessResult {
  status: string;
  p30: number;
  ci: [number, number];
  evidence_level: EvidenceLevel;
  data_completeness: number;
  attributions: Attribution[];
  features: Record<string, number>;
  model: { version: string; status: ModelStatus; source: string };
  glucose: GlucoseStats;
  snapshot_id: number | null;
  state: LevelState;
  config: Pick<
    RiskConfig,
    'p30_high' | 'p30_medium' | 'low_interval_days' | 'max_same_level_days' | 'daily_alert_cap'
  >;
  disclaimer: string;
}

export interface RecheckTask {
  id: number;
  level: Level;
  due_at: string;
  attempts: number;
  channels: Channel[];
  note: string | null;
  overdue: boolean;
}

export interface BoardRow {
  resident_id: string;
  display_name: string;
  level: Level;
  level_text: string;
  p30: number | null;
  assessed_at: string | null;
  next_recheck_at: string | null;
  reason: string | null;
  unread_alerts: number;
}

/* ---------- 血糖旧线（接口文档第 5 章） ---------- */

export type GlucoseRisk = 'HIGH' | 'MEDIUM' | 'LOW';

export interface GlucosePrediction {
  status: string;
  current: number;
  predicted_min: number;
  probability: number;
  slope: number;
  risk: GlucoseRisk;
  suggestion: string;
  advice: string;
  prediction_curve: number[];
  prediction_labels: string[];
  curve_note: string;
  prediction_curve_note: string;
}

export interface GlucoseInputResult {
  status: string;
  message: string;
  current: number;
  count: number;
  record_id: number;
  prediction: GlucosePrediction | null;
  last_input_at: string;
}

export interface GlucoseHistory {
  status: string;
  glucose: number[];
  time: string[];
  count: number;
  last_input_at: string | null;
}

export interface PredictResult extends GlucosePrediction {
  count: number;
  user: string;
  history: number[];
  time: string[];
  should_alarm: boolean;
  alarm_cooldown: number;
}

export interface PredictWaiting {
  status: 'waiting';
  message: string;
  count: number;
  should_alarm: boolean;
  alarm_cooldown: number;
}

export interface ExplainResult {
  status: string;
  method?: string;
  method_note?: string;
  base_probability?: number;
  top_features?: Attribution[];
  all_features?: Attribution[];
  global_importance?: { feature: string; importance: number }[];
  window?: number[];
  message?: string;
  count?: number;
}

/* ---------- 心电（接口文档第 6 章） ---------- */

export interface EcgRecord {
  id: number;
  device_id: string;
  source: 'device' | 'manual' | 'demo';
  sampled_at: string;
  sample_rate: number;
  duration_s: number;
  lead_count: number;
  quality_score: number;
  quality_flags: string[];
  status: EcgStatus;
  conclusion: EcgConclusion;
  conclusion_text: string;
  af_probability: number | null;
  confidence: number;
  heart_rate: number | null;
  algorithm_version: string;
  is_demo: boolean;
  received_at: string;
  metrics: {
    r_peaks: number;
    hrv: HrvMetrics;
    rhythm_screen: {
      af_probability: number;
      irregular: boolean;
      reason_codes: string[];
      method: string;
      trained: boolean;
    };
    morphology: Record<string, number>;
    quality_metrics: Record<string, number>;
    baseline_comparison: BaselineComparison;
    message: string;
  };
}

export interface EcgRecordDetail {
  status: string;
  record: EcgRecord;
}

export interface EcgWaveform {
  status: string;
  record_id: number;
  sample_rate: number;
  unit: string;
  samples: number[];
}

export interface EcgAnalyzeResult {
  ok: boolean;
  record?: EcgRecord;
  message: string;
  model_status: string;
  disclaimer: string;
}

export interface EcgBaselineResult {
  ok: boolean;
  baseline?: EcgBaseline;
  message?: string;
}

/* ---------- 30 分钟风险（接口文档第 7 章） ---------- */

export interface RiskHistoryPoint {
  t: string;
  p30: number;
  ci_low: number;
  ci_high: number;
}

export interface RiskHistory {
  status: string;
  hours: number;
  points: RiskHistoryPoint[];
}

export interface RiskProfile {
  age: number | null;
  diabetes_years: number | null;
  hba1c: number | null;
  hypertension: number;
  heart_failure: number;
  stroke: number;
  vascular_disease: number;
  osa: number;
  bmi: number | null;
  diabetes: boolean;
  long_diabetes: boolean;
  poor_glycemia: boolean;
}

export interface RiskProfilePayload {
  age?: number | null;
  diabetes_years?: number | null;
  hba1c?: number | null;
  hypertension?: number;
  heart_failure?: number;
  stroke?: number;
  vascular_disease?: number;
  osa?: number;
  bmi?: number | null;
}

export interface RiskConfigUpdateResult {
  status: string;
  applied: string[];
  rejected: string[];
  config: RiskConfig;
}

/* ---------- 机构看板（第 9 章） ---------- */

export interface BoardResult {
  status: string;
  org: string;
  count: number;
  rows: BoardRow[];
  generated_at: string;
}

/* ---------- Django 兼容层（第 10 章） ---------- */

export type AlertLevel = 'HIGH' | 'MEDIUM' | 'LOW';
export type AlertCategory = 'glucose' | 'af_risk';

export interface AlertItem {
  id: number;
  level: AlertLevel;
  category: AlertCategory;
  title: string;
  message: string;
  created_at: string;
  is_read: boolean;
  email_sent: boolean;
  email_note: string;
}

export interface AlertsList {
  status: string;
  count: number;
  unread: number;
  alerts: AlertItem[];
}

export interface AlertReadResult {
  status: string;
  updated: number;
  unread: number;
}

export interface AlertSettings {
  email_enabled: boolean;
  dnd_start: string;
  dnd_end: string;
}

export interface AlertSettingsResult {
  status: string;
  settings: AlertSettings;
}

export type FeedbackKind = 'effect' | 'symptom' | 'followup' | 'other';

export interface FeedbackItem {
  id: number;
  kind: FeedbackKind;
  content: string;
  related_id: number | null;
  created_at: string;
}

export interface FeedbackList {
  status: string;
  items: FeedbackItem[];
}

export interface FeedbackCreateResult {
  status: string;
  id: number;
  message: string;
}

export interface OrgOverviewResident {
  id: string;
  user_id: number;
  username: string;
  level: string;
  glucose: number;
  predicted_min: number;
  probability: number; // 已乘 100（守则 7.3 的坑）
  af: number; // 已乘 100
  updated: string;
  updated_at: string;
  status: string;
  org: string;
}

export interface OrgOverview {
  status: string;
  can_manage: boolean;
  org: { name: string; code: string } | null;
  stats: {
    residents: number;
    high: number;
    pending_alerts: number;
    coverage: number;
    alerts: number;
  };
  residents: OrgOverviewResident[];
  alerts: {
    id: string;
    resident_id: string;
    time: string;
    level: AlertLevel;
    source: string;
    title: string;
    state: string;
  }[];
}
