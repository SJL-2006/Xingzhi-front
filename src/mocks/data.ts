import type {
  AlertItem,
  Attribution,
  CurrentState,
  EcgRecord,
  EcgWaveform,
  FeedbackItem,
  PublicUser,
  RecheckTask,
  RiskConfig,
  RiskHistoryPoint,
  RiskProfile as RiskProfileType,
} from '@/types/api';

// 仅用于本地开发/单测的内存数据。字段名严格按接口文档，禁止自创（守则 11.2）。
// 这里不写任何 localStorage，健康数据只存在于内存。

export interface MockUser extends PublicUser {
  password: string;
  /** 是否有机构成员身份（决定 /api/org/risk-board 是否 403） */
  org: boolean;
}

export const DISCLAIMER = '筛查提示，不构成诊断；疑似需由医生判读';

export interface GlucoseSample {
  value: number;
  time: string;
}

export interface MockEcgRecord {
  record: EcgRecord;
  waveform: EcgWaveform;
}

export interface MockDb {
  users: MockUser[];
  currentUser: MockUser | null;
  loginFailures: Record<string, { count: number; lockedUntil: number }>;
  glucose: GlucoseSample[];
  ecgRecords: Map<number, MockEcgRecord>;
  nextEcgId: number;
  baselineVersion: number;
  riskState: CurrentState;
  config: RiskConfig;
  profile: RiskProfileType;
  tasks: RecheckTask[];
  completedTaskIds: number[];
  alerts: AlertItem[];
  alertSettings: { email_enabled: boolean; dnd_start: string; dnd_end: string };
  feedback: FeedbackItem[];
  nextFeedbackId: number;
}

const USER_SEED: MockUser[] = [
  { id: 3, username: 'demo', password: 'demo1234', is_staff: false, is_superuser: false, org: false },
  { id: 4, username: 'admin', password: 'admin1234', is_staff: true, is_superuser: false, org: true },
  { id: 5, username: 'org', password: 'org1234', is_staff: false, is_superuser: false, org: true },
];

const iso = (ms: number) => new Date(ms).toISOString();

function synthWaveform(seconds = 10, rate = 250): number[] {
  const count = seconds * rate;
  return Array.from({ length: count }, (_, index) => {
    const t = index / rate;
    const value =
      0.35 * Math.sin(2 * Math.PI * 1.2 * t) +
      0.06 * Math.sin(2 * Math.PI * 40 * t) +
      0.03 * Math.sin(2 * Math.PI * 0.25 * t);
    return Number(value.toFixed(4));
  });
}

function seedEcgRecord(now: number): MockEcgRecord {
  const samples = synthWaveform(10, 250);
  const record: EcgRecord = {
    id: 41,
    device_id: 'ECG-HANDHELD-01',
    source: 'device',
    sampled_at: iso(now - 24 * 60 * 60 * 1000),
    sample_rate: 250,
    duration_s: 10,
    lead_count: 1,
    quality_score: 88,
    quality_flags: [],
    status: 'analyzed',
    conclusion: 'normal',
    conclusion_text: '未见明显节律异常',
    af_probability: 0.06,
    confidence: 0.82,
    heart_rate: 72,
    algorithm_version: 'ecg-pipeline-2026.11-v1',
    is_demo: false,
    received_at: iso(now - 24 * 60 * 60 * 1000 + 5000),
    metrics: {
      r_peaks: 12,
      hrv: {
        count: 12,
        mean_hr: 72,
        sdnn_ms: 41.2,
        rmssd_ms: 38.7,
        pnn50: 12.5,
        rr_cv: 0.052,
        irregular_beat_ratio: 0.03,
      },
      rhythm_screen: {
        af_probability: 0.06,
        irregular: false,
        reason_codes: [],
        method: 'rr-irregularity-v1',
        trained: false,
      },
      morphology: { dims: 32 },
      quality_metrics: {
        flatline_ratio: 0,
        still_ratio: 0.9,
        saturation_ratio: 0,
        wander_mv: 0.2,
        noise_ratio: 0.3,
        amplitude_mv: 0.8,
      },
      baseline_comparison: {
        available: true,
        conclusion: 'normal',
        confidence: 0.55,
        rr_deviation: 0.04,
        morph_similarity: 0.93,
        message: '与个人基线基本一致',
      },
      message: '未见明显节律异常（筛查结果，不能替代医生判读）',
    },
  };
  return {
    record,
    waveform: { status: 'success', record_id: 41, sample_rate: 250, unit: 'mV', samples },
  };
}

function seedHistory(now: number): RiskHistoryPoint[] {
  const points: RiskHistoryPoint[] = [];
  for (let index = 0; index < 96; index += 1) {
    const p30 = Number((0.07 + 0.1 * (0.5 + 0.5 * Math.sin(index / 7))).toFixed(4));
    points.push({
      t: iso(now - (95 - index) * 15 * 60 * 1000),
      p30,
      ci_low: Number(Math.max(0, p30 - 0.05).toFixed(4)),
      ci_high: Number(Math.min(1, p30 + 0.08).toFixed(4)),
    });
  }
  return points;
}

export const ATTRIBUTIONS: Attribution[] = [
  {
    feature: 'glucose_cv',
    label: '血糖变异系数',
    value: 0.31,
    contribution: 0.42,
    direction: 'increase',
  },
  {
    feature: 'rmssd_deficit',
    label: '心率变异性低于个人基线',
    value: 0.28,
    contribution: 0.31,
    direction: 'increase',
  },
  {
    feature: 'night_flag',
    label: '当前处于夜间时段',
    value: 0,
    contribution: -0.05,
    direction: 'decrease',
  },
];

export function createDb(): MockDb {
  const now = Date.now();
  const glucose: GlucoseSample[] = [6.1, 6.4, 6.2, 5.9, 6.4, 6.7, 6.4].map((value, index) => ({
    value,
    time: iso(now - (8 - index) * 5 * 60 * 1000),
  }));

  const riskState: CurrentState = {
    level: 'medium',
    level_text: '中风险',
    set_at: iso(now - 40 * 60 * 1000),
    reason: '30 分钟风险概率 0.184 达中风险阈值；存在弱证据：心率不规则',
    next_recheck_at: iso(now + 3 * 60 * 60 * 1000),
    p30: 0.184,
    ci: [0.121, 0.268],
    evidence_level: 'weak',
    attributions: ATTRIBUTIONS,
    model_status: 'prior_uncalibrated',
    assessed_at: iso(now - 40 * 60 * 1000),
    task: {
      id: 12,
      due_at: iso(now + 3 * 60 * 60 * 1000),
      level: 'medium',
      channels: ['inapp', 'email'],
    },
    baseline: {
      version: 2,
      created_at: iso(now - 9 * 24 * 60 * 60 * 1000),
      valid_until: iso(now + 81 * 24 * 60 * 60 * 1000),
    },
  };

  const config: RiskConfig = {
    low_interval_days: 7,
    low_interval_options: [1, 3, 7, 14, 30],
    medium_per_day: 3,
    medium_min_interval_hours: 4,
    medium_times: ['08:00', '13:00', '19:00'],
    p30_high: 0.3,
    p30_medium: 0.1,
    downgrade_residency_hours: 24,
    escalation_confirmations: 2,
    max_same_level_days: 14,
    daily_alert_cap: 3,
    pierce_dnd_level: 'high',
    notify_family_on_high: true,
    notify_org_on_high: true,
  };

  const profile: RiskProfileType = {
    age: 67,
    diabetes_years: 12,
    hba1c: 7.9,
    hypertension: 1,
    heart_failure: 0,
    stroke: 0,
    vascular_disease: 0,
    osa: 0,
    bmi: 26.4,
    diabetes: true,
    long_diabetes: true,
    poor_glycemia: false,
  };

  const tasks: RecheckTask[] = [
    {
      id: 12,
      level: 'medium',
      due_at: iso(now - 30 * 60 * 1000),
      attempts: 1,
      channels: ['inapp', 'email'],
      note: '中风险：今日 3 次检测（08:00 / 13:00 / 19:00）',
      overdue: true,
    },
    {
      id: 13,
      level: 'low',
      due_at: iso(now + 6 * 60 * 60 * 1000),
      attempts: 0,
      channels: ['inapp', 'email'],
      note: '低风险：按间隔复核',
      overdue: false,
    },
  ];

  const alerts: AlertItem[] = [
    {
      id: 5,
      level: 'HIGH',
      category: 'af_risk',
      title: '心血管风险升高',
      message: '30 分钟风险概率 0.41，已升级为高风险',
      created_at: iso(now - 20 * 60 * 1000),
      is_read: false,
      email_sent: true,
      email_note: '',
    },
    {
      id: 6,
      level: 'MEDIUM',
      category: 'glucose',
      title: '血糖波动提醒',
      message: '近 6 次血糖波动较大，建议按复核节奏复测',
      created_at: iso(now - 3 * 60 * 60 * 1000),
      is_read: false,
      email_sent: false,
      email_note: '免打扰时段内未发送邮件',
    },
    {
      id: 7,
      level: 'LOW',
      category: 'af_risk',
      title: '复核任务已生成',
      message: '已完成本次评估，建议按计划上传复查心电',
      created_at: iso(now - 26 * 60 * 60 * 1000),
      is_read: true,
      email_sent: true,
      email_note: '',
    },
  ];

  const feedback: FeedbackItem[] = [
    {
      id: 1,
      kind: 'effect',
      content: '按提示复核后，上传心电比之前顺畅了。',
      related_id: 41,
      created_at: iso(now - 2 * 24 * 60 * 60 * 1000),
    },
    {
      id: 2,
      kind: 'other',
      content: '希望血糖页面能显示最近一次测量时间。',
      related_id: null,
      created_at: iso(now - 24 * 60 * 60 * 1000),
    },
  ];

  const ecg = seedEcgRecord(now);

  return {
    users: USER_SEED.map((user) => ({ ...user })),
    currentUser: null,
    loginFailures: {},
    glucose,
    ecgRecords: new Map([[ecg.record.id, ecg]]),
    nextEcgId: 42,
    baselineVersion: 2,
    riskState,
    config,
    profile,
    tasks,
    completedTaskIds: [],
    alerts,
    alertSettings: { email_enabled: true, dnd_start: '22:00', dnd_end: '07:00' },
    feedback,
    nextFeedbackId: 3,
  };
}

export let db: MockDb = createDb();

export function resetDb(): void {
  db = createDb();
}

export function publicUser(user: MockUser): PublicUser {
  return {
    id: user.id,
    username: user.username,
    is_staff: user.is_staff,
    is_superuser: user.is_superuser,
  };
}

export function currentRiskHistory(): RiskHistoryPoint[] {
  return seedHistory(Date.now());
}
