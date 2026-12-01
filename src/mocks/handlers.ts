import { http, HttpResponse } from 'msw';
import { ecgToMv } from '@/lib/units';
import type {
  Attribution,
  EcgConclusion,
  EcgRecord,
  EcgStatus,
  EcgUploadResult,
  Level,
  LevelState,
} from '@/types/api';
import {
  ATTRIBUTIONS,
  DISCLAIMER,
  currentRiskHistory,
  db,
  publicUser,
  type MockUser,
} from './data';

// 助手接口是否放行到真实后端（本地联调用，见 .env.development.local）
const ASSISTANT_REAL = import.meta.env.VITE_ASSISTANT_REAL === 'true';

type JsonBody = Parameters<typeof HttpResponse.json>[0];

const json = <T extends JsonBody>(data: T, status = 200) =>
  HttpResponse.json(data, { status });

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

async function readBody(request: Request): Promise<Record<string, unknown>> {
  try {
    const data: unknown = await request.json();
    return isRecord(data) ? data : {};
  } catch {
    return {};
  }
}

function pathname(request: Request): string {
  return new URL(request.url).pathname;
}

function requireUser(): MockUser | null {
  return db.currentUser;
}

function unauthorized() {
  return json({ detail: '未登录或会话已失效，请先登录' }, 401);
}

function forbidden(detail: string) {
  return json({ detail }, 403);
}

function idFrom(request: Request, suffix = ''): number | null {
  const pattern = new RegExp('/ecg/(\\d+)' + suffix + '$');
  const match = pathname(request).match(pattern);
  return match?.[1] ? Number(match[1]) : null;
}

function recheckIdFrom(request: Request): number | null {
  const match = pathname(request).match(/\/recheck\/(\d+)\/done$/);
  return match?.[1] ? Number(match[1]) : null;
}

function normalizeSamples(input: unknown): number[] {
  if (Array.isArray(input)) {
    return input.map((value) => Number(value)).filter((value) => Number.isFinite(value));
  }
  if (typeof input === 'string') {
    return input
      .split(/[\s,;]+/)
      .map((token) => Number(token))
      .filter((value) => Number.isFinite(value));
  }
  return [];
}

function toStorageWaveform(samples: number[], rate: number, unit: 'mV' | 'uV' | 'V'): number[] {
  const mvValues = samples.map((value) => ecgToMv(value, unit));
  const step = Math.max(1, rate / 250);
  const result: number[] = [];
  for (let index = 0; index < mvValues.length; index += step) {
    const value = mvValues[Math.floor(index)];
    if (value !== undefined) result.push(Number(value.toFixed(4)));
    if (result.length >= 30000) break;
  }
  return result;
}

function levelText(level: Level): string {
  if (level === 'high') return '高风险';
  if (level === 'medium') return '中风险';
  if (level === 'low') return '低风险';
  return '未评估';
}

function levelFromP30(p30: number): Level {
  if (p30 >= db.config.p30_high) return 'high';
  if (p30 >= db.config.p30_medium) return 'medium';
  return 'low';
}

function average(values: number[]): number | null {
  if (values.length === 0) return null;
  return Number((values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(2));
}

interface PredictionShape {
  status: string;
  current: number;
  predicted_min: number;
  probability: number;
  slope: number;
  risk: 'HIGH' | 'MEDIUM' | 'LOW';
  suggestion: string;
  advice: string;
  prediction_curve: number[];
  prediction_labels: string[];
  curve_note: string;
  prediction_curve_note: string;
}

function buildPrediction(): PredictionShape | null {
  const values = db.glucose.map((sample) => sample.value);
  if (values.length < 6) return null;
  const current = values[values.length - 1] ?? 0;
  const windowValues = values.slice(-6);
  const min = Math.min(...windowValues);
  const predictedMin = Math.max(0, Number((min - 0.6).toFixed(1)));
  const probability = 0.18;
  const slope = -0.42;
  const risk =
    current < 3.9 || (predictedMin < 3.9 && probability > 0.75)
      ? 'HIGH'
      : probability > 0.5
        ? 'MEDIUM'
        : 'LOW';
  const curve = Array.from({ length: 6 }, (_, index) =>
    Number((current + (predictedMin - current) * (index / 5)).toFixed(1)),
  );
  return {
    status: 'success',
    current,
    predicted_min: predictedMin,
    probability,
    slope,
    risk,
    suggestion: '当前血糖平稳，保持规律监测',
    advice: '按计划复测；如出现心慌、出汗、手抖等低血糖症状，请及时处理并就医评估。',
    prediction_curve: curve,
    prediction_labels: ['+0min', '+5min', '+10min', '+15min', '+20min', '+30min'],
    curve_note: '预测为模型输出，需结合实际测量。',
    prediction_curve_note: '曲线基于最近 6 个血糖点。',
  };
}

function makeRecord(params: {
  id: number;
  status: EcgStatus;
  conclusion: EcgConclusion;
  conclusionText: string;
  qualityScore: number;
  flags: string[];
  heartRate: number | null;
  afProbability: number | null;
  sampleRate: number;
  duration: number;
  deviceId: string;
  source: 'manual' | 'device' | 'demo';
  sampledAt: string;
  message: string;
}): EcgRecord {
  const nowIso = new Date().toISOString();
  return {
    id: params.id,
    device_id: params.deviceId,
    source: params.source,
    sampled_at: params.sampledAt,
    sample_rate: params.sampleRate,
    duration_s: params.duration,
    lead_count: 1,
    quality_score: params.qualityScore,
    quality_flags: params.flags,
    status: params.status,
    conclusion: params.conclusion,
    conclusion_text: params.conclusionText,
    af_probability: params.afProbability,
    confidence: 0.8,
    heart_rate: params.heartRate,
    algorithm_version: 'ecg-pipeline-2026.11-v1',
    is_demo: false,
    received_at: nowIso,
    metrics: {
      r_peaks: params.heartRate ? Math.max(1, Math.round((params.heartRate / 60) * params.duration)) : 0,
      hrv: {
        count: params.heartRate ? Math.max(1, Math.round((params.heartRate / 60) * params.duration)) : 0,
        mean_hr: params.heartRate ?? 0,
        sdnn_ms: params.status === 'analyzed' ? 41.2 : 0,
        rmssd_ms: params.status === 'analyzed' ? 38.7 : 0,
        pnn50: params.status === 'analyzed' ? 12.5 : 0,
        rr_cv: params.status === 'analyzed' ? 0.052 : 0,
        irregular_beat_ratio: params.status === 'analyzed' ? 0.03 : 0,
      },
      rhythm_screen: {
        af_probability: params.afProbability ?? 0,
        irregular: params.conclusion === 'suspected_af',
        reason_codes: [],
        method: 'rr-irregularity-v1',
        trained: false,
      },
      morphology: { dims: 32 },
      quality_metrics: {
        flatline_ratio: params.flags.includes('flatline') ? 1 : 0,
        still_ratio: 0.9,
        saturation_ratio: 0,
        wander_mv: 0.2,
        noise_ratio: 0.3,
        amplitude_mv: 0.8,
      },
      baseline_comparison: {
        available: db.baselineVersion > 0,
        conclusion: params.status === 'analyzed' ? 'normal' : 'inconclusive',
        confidence: params.status === 'analyzed' ? 0.55 : 0,
        rr_deviation: params.status === 'analyzed' ? 0.04 : null,
        morph_similarity: params.status === 'analyzed' ? 0.93 : null,
        message:
          params.status === 'analyzed' ? '与个人基线基本一致' : '尚无个人参考基线',
      },
      message: params.message,
    },
  };
}

function uploadResultOf(record: EcgRecord, level?: LevelState): EcgUploadResult {
  const analyzed = record.status === 'analyzed';
  return {
    ok: analyzed,
    status: record.status,
    record_id: record.id,
    conclusion: record.conclusion,
    conclusion_text: record.conclusion_text,
    quality: {
      score: record.quality_score,
      flags: record.quality_flags,
      ok: analyzed,
    },
    af_probability: record.af_probability,
    heart_rate: record.heart_rate,
    message: record.metrics.message,
    hv: analyzed ? record.metrics.hrv : null,
    baseline_comparison: record.metrics.baseline_comparison,
    model_status: 'screening_rule_based',
    algorithm_version: record.algorithm_version,
    disclaimer: DISCLAIMER,
    level,
    baseline: null,
  };
}

/** 本地知识库模式的演示答复：只引用 mock 库里的状态，不编造新功能。 */
function mockAssistantAnswer(question: string): string {
  const state = db.riskState;
  const latest = db.glucose[db.glucose.length - 1];
  if (question.includes('血糖')) {
    if (!latest) return '你还没有记录血糖。可以在「血糖记录」页录入一次，系统会给出未来 30 分钟的低血糖风险提示。';
    return `最近一次血糖 ${latest.value} mmol/L（${new Date(latest.time).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}）。建议按计划复测，空腹和餐后 2 小时分开看趋势；如果出现心慌、出汗、手抖，先按低血糖处理并及时就医。`;
  }
  if (question.includes('心电') || question.includes('房颤') || question.includes('心律')) {
    return '心电记录页支持上传 10–120 秒的单导联波形（csv / txt / json），也可以从设备导出原始采样值。质量分低于 60 建议重测；结论分正常、不确定、疑似房颤三种，疑似或不确定都需要医生判读，本系统不做诊断。';
  }
  if (question.includes('风险') || question.includes('p30') || question.includes('等级')) {
    return `当前综合风险是「${state.level_text}」${state.p30 === null ? '' : `，30 分钟风险概率 ${(state.p30 * 100).toFixed(1)}%`}。这个概率是模型输出、尚未校准，只用于筛查排序，不能当作诊断结论。`;
  }
  if (question.includes('复核') || question.includes('计划') || question.includes('多久')) {
    const next = state.next_recheck_at ? new Date(state.next_recheck_at) : null;
    const when = next ? next.toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '按系统提示';
    return `下一次复核时间在 ${when}。低风险按间隔自检，中风险每天多次，高风险建议立即就医。到「健康计划」页可以标记完成或直接上传心电。`;
  }
  if (question.includes('吃') || question.includes('饮食') || question.includes('食谱')) {
    return '切到上面的「饮食规划」标签，填一下年龄、身高体重、活动量和忌口，系统会按糖尿病膳食规则生成三餐方案，还能按餐换菜。方案只是饮食参考，不替代医生和营养师。';
  }
  if (question.includes('语音')) {
    return '点输入框右边的麦克风就能用语音提问，前提是页面通过 HTTPS 或 localhost 访问并允许麦克风权限；回答默认会朗读，可以点「播报」关掉。';
  }
  return `我是小知。可以问我血糖、心电、风险等级、复核计划怎么用，也可以问今天的饮食安排。当前风险等级是「${state.level_text}」。`;
}

export const handlers = [
  // ---------- 认证（FastAPI 旧线） ----------
  http.post(/\/api\/auth\/login$/, async ({ request }) => {
    const body = await readBody(request);
    const username = typeof body.username === 'string' ? body.username.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    if (!username) return json({ detail: '用户名不能为空' }, 400);
    if (!password) return json({ detail: '密码不能为空' }, 400);

    const now = Date.now();
    const failure = db.loginFailures[username];
    if (failure && failure.lockedUntil > now) {
      const seconds = Math.ceil((failure.lockedUntil - now) / 1000);
      return HttpResponse.json(
        { detail: `登录失败次数过多，请 ${seconds} 秒后再试` },
        { status: 429, headers: { 'Retry-After': String(seconds) } },
      );
    }

    const user = db.users.find((item) => item.username === username);
    if (!user || user.password !== password) {
      const count = (failure?.count ?? 0) + 1;
      if (count >= 5) {
        db.loginFailures[username] = { count, lockedUntil: now + 300_000 };
        return HttpResponse.json(
          { detail: '登录失败次数过多，请 300 秒后再试' },
          { status: 429, headers: { 'Retry-After': '300' } },
        );
      }
      db.loginFailures[username] = { count, lockedUntil: 0 };
      return json({ detail: '用户名或密码错误' }, 401);
    }

    delete db.loginFailures[username];
    db.currentUser = user;
    return json({ status: 'success', message: '登录成功', user: publicUser(user) });
  }),

  http.post(/\/api\/auth\/register$/, async ({ request }) => {
    const body = await readBody(request);
    const username = typeof body.username === 'string' ? body.username.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const passwordConfirm =
      typeof body.password_confirm === 'string' ? body.password_confirm : '';
    const errors: string[] = [];
    if (!username) errors.push('用户名不能为空');
    if (password.length < 8) errors.push('密码长度至少 8 位');
    if (passwordConfirm && passwordConfirm !== password) errors.push('两次输入的密码不一致');
    if (errors.length > 0) return json({ detail: errors.join('；') }, 400);
    if (db.users.some((item) => item.username === username)) {
      return json({ detail: '用户名已存在' }, 400);
    }
    const nextId = Math.max(...db.users.map((item) => item.id)) + 1;
    const user: MockUser = {
      id: nextId,
      username,
      password,
      is_staff: false,
      is_superuser: false,
      org: false,
    };
    db.users.push(user);
    db.currentUser = user;
    return json({ status: 'success', message: '注册成功，已自动登录', user: publicUser(user) });
  }),

  http.post(/\/api\/auth\/logout$/, () => {
    db.currentUser = null;
    return json({ status: 'success', message: '已退出登录' });
  }),

  http.get(/\/api\/auth\/me$/, () => {
    const user = requireUser();
    if (!user) return unauthorized();
    return json({ status: 'success', user: publicUser(user) });
  }),

  // Django csrftoken 下发（接口文档 10 章）
  http.get(/\/django\/login\/$/, () => {
    return new HttpResponse('<!doctype html><html><body>mock login</body></html>', {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Set-Cookie': 'csrftoken=mock-csrf-token; Path=/',
      },
    });
  }),

  // ---------- 血糖旧线 ----------
  http.get(/\/api\/glucose_history$/, () => {
    if (!requireUser()) return unauthorized();
    const glucose = db.glucose.map((item) => item.value);
    return json({
      status: 'success',
      glucose,
      time: db.glucose.map((item) => item.time),
      count: glucose.length,
      last_input_at: db.glucose[db.glucose.length - 1]?.time ?? null,
    });
  }),

  http.get(/\/api\/predict$/, () => {
    const user = requireUser();
    if (!user) return unauthorized();
    const prediction = buildPrediction();
    if (!prediction) {
      return json({
        status: 'waiting',
        message: `需要至少 6 条数据，当前 ${db.glucose.length} 条`,
        count: db.glucose.length,
        should_alarm: false,
        alarm_cooldown: 1800,
      });
    }
    return json({
      ...prediction,
      count: db.glucose.length,
      user: user.username,
      history: db.glucose.map((item) => item.value),
      time: db.glucose.map((item) => item.time),
      should_alarm: false,
      alarm_cooldown: 1800,
    });
  }),

  http.get(/\/api\/explain$/, () => {
    if (!requireUser()) return unauthorized();
    if (db.glucose.length < 6) {
      return json({
        status: 'waiting',
        message: `需要至少 6 条数据，当前 ${db.glucose.length} 条`,
        count: db.glucose.length,
      });
    }
    const attributions: Attribution[] = ATTRIBUTIONS;
    return json({
      status: 'success',
      method: 'shap_tree_explainer',
      method_note: 'SHAP TreeExplainer 局部解释（演示数据）',
      base_probability: 0.21,
      top_features: attributions,
      all_features: attributions,
      global_importance: [{ feature: 'min_value', importance: 0.12 }],
      window: db.glucose.slice(-6).map((item) => item.value),
    });
  }),

  http.post(/\/api\/input_glucose$/, async ({ request }) => {
    if (!requireUser()) return unauthorized();
    const body = await readBody(request);
    const value = Number(body.glucose);
    if (!Number.isFinite(value) || value < 2.2 || value > 33.3) {
      return json({ status: 'error', message: '血糖值需在 2.2–33.3 mmol/L 之间' }, 400);
    }
    const last = db.glucose[db.glucose.length - 1];
    if (last) {
      const remaining = Math.ceil((300_000 - (Date.now() - new Date(last.time).getTime())) / 1000);
      if (remaining > 0) {
        return HttpResponse.json(
          {
            status: 'error',
            message: `输入过快，请 ${remaining} 秒后再输入`,
            current: last.value,
          },
          { status: 429, headers: { 'Retry-After': String(remaining) } },
        );
      }
    }
    const nowIso = new Date().toISOString();
    db.glucose.push({ value, time: nowIso });
    if (db.glucose.length > 200) db.glucose.splice(0, db.glucose.length - 200);
    const prediction = buildPrediction();
    return json({
      status: 'success',
      message: '输入成功',
      current: value,
      count: db.glucose.length,
      record_id: 128 + db.glucose.length,
      prediction,
      last_input_at: nowIso,
    });
  }),

  http.post(/\/api\/reset$/, () => {
    if (!requireUser()) return unauthorized();
    const deleted = db.glucose.length;
    db.glucose = [];
    return json({
      status: 'success',
      message: '已清空输入序列；血糖记录作为历史档案保留',
      deleted,
      user: db.currentUser?.username ?? '',
    });
  }),

  // ---------- 30 分钟风险 ----------
  http.get(/\/api\/(?:api\/)?risk\/current$/, () => {
    if (!requireUser()) return unauthorized();
    return json({ status: 'success', state: db.riskState, disclaimer: DISCLAIMER });
  }),

  http.get(/\/api\/(?:api\/)?risk\/history(?:\?[^#]*)?$/, ({ request }) => {
    if (!requireUser()) return unauthorized();
    const url = new URL(request.url);
    const raw = Number(url.searchParams.get('hours'));
    const hours = Number.isFinite(raw) && raw > 0 ? Math.min(720, Math.max(1, Math.floor(raw))) : 24;
    return json({ status: 'success', hours, points: currentRiskHistory() });
  }),

  http.get(/\/api\/(?:api\/)?risk\/config$/, () => {
    if (!requireUser()) return unauthorized();
    return json({ status: 'success', config: db.config });
  }),

  http.put(/\/api\/(?:api\/)?risk\/config$/, async ({ request }) => {
    const user = requireUser();
    if (!user) return unauthorized();
    if (!user.is_staff && !user.is_superuser) {
      return forbidden('仅管理员可修改风险配置');
    }
    const body = await readBody(request);
    const applied: string[] = [];
    const rejected: string[] = [];
    const configRecord = db.config as unknown as Record<string, unknown>;
    for (const [key, value] of Object.entries(body)) {
      if (key === 'low_interval_options' || !(key in configRecord)) {
        rejected.push(key);
        continue;
      }
      configRecord[key] = value;
      applied.push(key);
    }
    return json({ status: 'success', applied, rejected, config: db.config });
  }),

  http.get(/\/api\/(?:api\/)?risk\/profile$/, () => {
    if (!requireUser()) return unauthorized();
    return json({ status: 'success', profile: db.profile });
  }),

  http.put(/\/api\/(?:api\/)?risk\/profile$/, async ({ request }) => {
    if (!requireUser()) return unauthorized();
    const body = await readBody(request);
    const allowed = [
      'age',
      'diabetes_years',
      'hba1c',
      'hypertension',
      'heart_failure',
      'stroke',
      'vascular_disease',
      'osa',
      'bmi',
    ] as const;
    const profileRecord = db.profile as unknown as Record<string, unknown>;
    for (const key of allowed) {
      if (key in body) profileRecord[key] = body[key];
    }
    const years = db.profile.diabetes_years ?? 0;
    db.profile.diabetes = years > 0;
    db.profile.long_diabetes = years >= 10;
    db.profile.poor_glycemia = (db.profile.hba1c ?? 0) >= 8;
    return json({ status: 'success', profile: db.profile });
  }),

  http.post(/\/api\/(?:api\/)?risk\/assess$/, async ({ request }) => {
    if (!requireUser()) return unauthorized();
    const body = await readBody(request);
    const sampleList = Array.isArray(body.samples) ? body.samples : [];
    const values: number[] = [];
    for (const item of sampleList) {
      if (isRecord(item) && 'value' in item) {
        const value = Number(item.value);
        if (Number.isFinite(value)) values.push(value);
      }
    }
    const count = values.length;
    const completeness = Number(Math.min(1, count / 6).toFixed(2));
    const p30 = Number(
      (count === 0 ? 0.05 : 0.07 + Math.min(0.16, count * 0.018)).toFixed(3),
    );
    const level = levelFromP30(p30);
    const text = levelText(level);
    const nowIso = new Date().toISOString();
    const nextRecheck = new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString();
    const evidence = count >= 6 ? 'weak' : 'insufficient';
    const state: LevelState = {
      level,
      level_text: text,
      previous_level: db.riskState.level,
      action: 'reassess',
      reasons: [
        `30 分钟风险概率 ${p30.toFixed(3)} ${level === 'low' ? '未达中风险阈值' : `达${text}阈值`}`,
      ],
      rules_fired: level === 'high' ? ['p30_high_with_clinical_risk'] : level === 'medium' ? ['p30_medium'] : ['low_default'],
      note: count < 6 ? '血糖数据不足，结论仅供参考' : '升级需连续 2 次同向评估',
      next_recheck_at: nextRecheck,
      task_id: 12,
      channels: ['inapp', 'email'],
      alert_id: null,
    };

    db.riskState = {
      ...db.riskState,
      level,
      level_text: text,
      set_at: nowIso,
      assessed_at: nowIso,
      reason: state.reasons?.[0] ?? '',
      next_recheck_at: nextRecheck,
      p30,
      ci: [
        Number(Math.max(0, p30 - 0.06).toFixed(3)),
        Number(Math.min(1, p30 + 0.08).toFixed(3)),
      ],
      evidence_level: evidence,
      attributions: ATTRIBUTIONS,
    };

    const mean30 = average(values.slice(-6));
    return json({
      status: 'success',
      p30,
      ci: [Number(Math.max(0, p30 - 0.06).toFixed(3)), Number(Math.min(1, p30 + 0.08).toFixed(3))],
      evidence_level: evidence,
      data_completeness: completeness,
      attributions: ATTRIBUTIONS,
      features: {
        hypo_count_24h: values.filter((value) => value < 3.9).length,
        glucose_cv: 0.31,
        tir_24h: 0.68,
        glucose_mean_30: mean30 ?? 0,
        glucose_drop_flag: 1,
        night_flag: 0,
        heart_rate: 82,
        rmssd_deficit: 0.28,
        age: db.profile.age ?? 0,
        diabetes_years: db.profile.diabetes_years ?? 0,
        hba1c: db.profile.hba1c ?? 0,
        cha2ds2_va: 3,
        osa: db.profile.osa,
        bmi: db.profile.bmi ?? 0,
        recent_event_7d: 0,
        ecg_irregularity: 0.35,
      },
      model: {
        version: 'risk30-prior-logistic-2026.11-v1',
        status: 'prior_uncalibrated',
        source: 'prior',
      },
      glucose: {
        available: count > 0,
        count,
        mean_30: mean30,
        mean_60: average(values),
        mean_180: average(values),
        slope_30: count >= 2 ? -0.4 : null,
        cv: 0.31,
        tir: 0.68,
        hypo_count: values.filter((value) => value < 3.9).length,
        night_flag: 0,
        completeness,
      },
      snapshot_id: 318,
      state,
      config: {
        p30_high: db.config.p30_high,
        p30_medium: db.config.p30_medium,
        low_interval_days: db.config.low_interval_days,
        max_same_level_days: db.config.max_same_level_days,
        daily_alert_cap: db.config.daily_alert_cap,
      },
      disclaimer: DISCLAIMER,
    });
  }),

  // ---------- 心电 ----------
  http.post(/\/api\/(?:api\/)?ecg\/upload$/, async ({ request }) => {
    if (!requireUser()) return unauthorized();
    const body = await readBody(request);
    const rawSamples = normalizeSamples(body.samples);
    const sampleRate = Number(body.sample_rate);
    const unit = body.unit === 'uV' || body.unit === 'V' ? body.unit : 'mV';
    const duration = Number(body.duration_s) || (sampleRate > 0 ? rawSamples.length / sampleRate : 0);

    if (!(sampleRate >= 100 && sampleRate <= 1000)) {
      return json({ detail: '采样率超出支持范围 100–1000 Hz' }, 400);
    }
    if (rawSamples.length === 0) {
      return json({ detail: '波形样本不能为空' }, 400);
    }
    if (duration < 10 || duration > 120) {
      return json({ detail: '时长超出支持范围 10–120s' }, 400);
    }
    if (rawSamples.length > 120000) {
      return HttpResponse.json(
        {
          ok: false,
          status: 'rejected',
          record_id: null,
          message: '波形样本数超过上限 120000，请重测',
        },
        { status: 422 },
      );
    }

    const id = db.nextEcgId;
    db.nextEcgId += 1;
    const sampledAt = typeof body.sampled_at === 'string' ? body.sampled_at : new Date().toISOString();
    const source = body.source === 'device' || body.source === 'demo' ? body.source : 'manual';
    const deviceId = typeof body.device_id === 'string' ? body.device_id : '';

    let min = Number.POSITIVE_INFINITY;
    let max = Number.NEGATIVE_INFINITY;
    for (const sample of rawSamples) {
      if (sample < min) min = sample;
      if (sample > max) max = sample;
    }
    const flat = max - min < 0.05;

    const waveform = {
      status: 'success',
      record_id: id,
      sample_rate: 250,
      unit: 'mV',
      samples: toStorageWaveform(rawSamples, sampleRate, unit),
    };

    if (flat) {
      const record = makeRecord({
        id,
        status: 'rejected',
        conclusion: 'inconclusive',
        conclusionText: '无法判断',
        qualityScore: 41,
        flags: ['flatline', 'baseline_wander'],
        heartRate: null,
        afProbability: null,
        sampleRate,
        duration: Number(duration.toFixed(1)),
        deviceId,
        source,
        sampledAt,
        message: '波形质量不足（噪声过大；基线漂移严重），请检查电极后重测',
      });
      db.ecgRecords.set(id, { record, waveform });
      return HttpResponse.json(uploadResultOf(record), { status: 422 });
    }

    const record = makeRecord({
      id,
      status: 'analyzed',
      conclusion: 'normal',
      conclusionText: '未见明显节律异常',
      qualityScore: 88,
      flags: [],
      heartRate: 72,
      afProbability: 0.06,
      sampleRate,
      duration: Number(duration.toFixed(1)),
      deviceId,
      source,
      sampledAt,
      message: '未见明显节律异常（筛查结果，不能替代医生判读）',
    });
    db.ecgRecords.set(id, { record, waveform });

    const previousLevel = db.riskState.level;
    const nowIso = new Date().toISOString();
    const nextRecheck = new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString();
    const levelState: LevelState = {
      level: 'medium',
      level_text: '中风险',
      previous_level: previousLevel,
      action: 'hold',
      reasons: ['本次心电筛查未见明显节律异常', '血糖波动与心率变异性参与定级'],
      rules_fired: ['p30_medium'],
      note: '连续 2 次同向评估，维持中风险',
      next_recheck_at: nextRecheck,
      task_id: 12,
      channels: ['inapp', 'email'],
      alert_id: null,
    };
    db.riskState = {
      ...db.riskState,
      level: 'medium',
      level_text: '中风险',
      set_at: nowIso,
      assessed_at: nowIso,
      reason: '本次心电筛查未见明显节律异常；30 分钟风险概率 0.184 达中风险阈值',
      next_recheck_at: nextRecheck,
      p30: 0.184,
      ci: [0.121, 0.268],
      evidence_level: 'weak',
      attributions: ATTRIBUTIONS,
    };

    return json(uploadResultOf(record, levelState));
  }),

  http.get(/\/api\/(?:api\/)?ecg\/(\d+)$/, ({ request }) => {
    if (!requireUser()) return unauthorized();
    const id = idFrom(request);
    const stored = id !== null ? db.ecgRecords.get(id) : undefined;
    if (!stored) return json({ detail: '心电记录不存在' }, 404);
    return json({ status: 'success', record: stored.record });
  }),

  http.get(/\/api\/(?:api\/)?ecg\/(\d+)\/waveform$/, ({ request }) => {
    if (!requireUser()) return unauthorized();
    const id = idFrom(request, '/waveform');
    const stored = id !== null ? db.ecgRecords.get(id) : undefined;
    if (!stored) return json({ detail: '该记录没有可用的波形数据' }, 404);
    return json(stored.waveform);
  }),

  http.post(/\/api\/(?:api\/)?ecg\/(\d+)\/analyze$/, ({ request }) => {
    if (!requireUser()) return unauthorized();
    const id = idFrom(request, '/analyze');
    const stored = id !== null ? db.ecgRecords.get(id) : undefined;
    if (!stored) return json({ detail: '心电记录不存在' }, 404);
    const record: EcgRecord = {
      ...stored.record,
      status: 'analyzed',
      conclusion: 'normal',
      conclusion_text: '未见明显节律异常',
      quality_score: 82,
      quality_flags: [],
      heart_rate: stored.record.heart_rate ?? 72,
      af_probability: 0.06,
    };
    stored.record = record;
    return json({
      ok: true,
      record,
      message: '重新分析完成',
      model_status: 'screening_rule_based',
      disclaimer: DISCLAIMER,
    });
  }),

  http.post(/\/api\/(?:api\/)?ecg\/(\d+)\/baseline$/, ({ request }) => {
    if (!requireUser()) return unauthorized();
    const id = idFrom(request, '/baseline');
    const stored = id !== null ? db.ecgRecords.get(id) : undefined;
    if (!stored) return json({ detail: '心电记录不存在' }, 404);
    const record = stored.record;
    if (
      record.status !== 'analyzed' ||
      record.conclusion !== 'normal' ||
      record.quality_score < 60
    ) {
      return json(
        { ok: false, message: '仅质量合格且未见明显节律异常的记录可设为基线' },
        400,
      );
    }
    db.baselineVersion += 1;
    const validUntil = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString();
    record.metrics.baseline_comparison = {
      available: true,
      conclusion: 'normal',
      confidence: 0.55,
      rr_deviation: 0.02,
      morph_similarity: 0.95,
      message: '已更新个人参考基线',
    };
    return json({
      ok: true,
      baseline: {
        version: db.baselineVersion,
        rr_cv: 0.051,
        mean_hr: record.heart_rate ?? 71,
        valid_until: validUntil,
      },
    });
  }),

  // ---------- 复核任务 ----------
  http.get(/\/api\/(?:api\/)?recheck\/tasks$/, () => {
    if (!requireUser()) return unauthorized();
    const now = Date.now();
    return json({
      status: 'success',
      tasks: db.tasks.map((task) => ({
        ...task,
        overdue: new Date(task.due_at).getTime() <= now,
      })),
    });
  }),

  http.post(/\/api\/(?:api\/)?recheck\/(\d+)\/done$/, ({ request }) => {
    if (!requireUser()) return unauthorized();
    const id = recheckIdFrom(request);
    if (id === null) return json({ detail: '复核任务不存在' }, 404);
    if (db.completedTaskIds.includes(id)) {
      return json({ ok: false, message: '任务已结束' }, 400);
    }
    const index = db.tasks.findIndex((task) => task.id === id);
    if (index < 0) return json({ detail: '复核任务不存在' }, 404);
    db.tasks.splice(index, 1);
    db.completedTaskIds.push(id);
    return json({
      ok: true,
      task_id: id,
      completed_at: new Date().toISOString(),
    });
  }),

  // ---------- 机构看板 ----------
  http.get(/\/api\/(?:api\/)?org\/risk-board$/, () => {
    const user = requireUser();
    if (!user) return unauthorized();
    if (!user.org) return forbidden('仅机构账号可查看看板');
    return json({
      status: 'success',
      org: '示例社区卫生服务中心',
      count: 6,
      rows: [
        {
          resident_id: 'U-0001',
          display_name: '王**',
          level: 'high',
          level_text: '高风险',
          p30: 0.412,
          assessed_at: new Date(Date.now() - 20 * 60 * 1000).toISOString(),
          next_recheck_at: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
          reason: '30 分钟风险概率 0.412 达高风险阈值；存在红旗症状：胸痛',
          unread_alerts: 2,
        },
        {
          resident_id: 'U-0002',
          display_name: '李**',
          level: 'medium',
          level_text: '中风险',
          p30: 0.184,
          assessed_at: new Date(Date.now() - 40 * 60 * 1000).toISOString(),
          next_recheck_at: new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString(),
          reason: '30 分钟风险概率 0.184 达中风险阈值；存在弱证据：心率不规则',
          unread_alerts: 1,
        },
        {
          resident_id: 'U-0003',
          display_name: '张**',
          level: 'low',
          level_text: '低风险',
          p30: 0.062,
          assessed_at: new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString(),
          next_recheck_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
          reason: '未命中风险规则',
          unread_alerts: 0,
        },
        {
          resident_id: 'U-0004',
          display_name: '赵**',
          level: 'unassessed',
          level_text: '未评估',
          p30: null,
          assessed_at: null,
          next_recheck_at: null,
          reason: null,
          unread_alerts: 0,
        },
      ],
      generated_at: new Date().toISOString(),
    });
  }),


  // ---------- 智能助手（悬浮球） ----------
  // VITE_ASSISTANT_REAL=true（.env.local）时不再拦截，让请求经 vite 代理打到真实助手后端
  ...(ASSISTANT_REAL
    ? []
    : [
  http.get(/\/api\/(?:api\/)?assistant\/status$/, () => {
    if (!requireUser()) return unauthorized();
    return json({
      status: 'success',
      name: '小知',
      mode: 'kb',
      llm_configured: false,
      model: 'qwen-plus',
      hourly_limit: 60,
      suggestions: [
        '我的风险等级是什么意思？',
        '血糖多久测一次合适？',
        '心电报告怎么看？',
        '下一次复核是什么时候？',
      ],
      disclaimer: DISCLAIMER,
    });
  }),

  http.post(/\/api\/(?:api\/)?assistant\/chat$/, async ({ request }) => {
    if (!requireUser()) return unauthorized();
    const body = await readBody(request);
    const messages = Array.isArray(body.messages) ? body.messages : [];
    const lastMessage = messages[messages.length - 1];
    const question =
      isRecord(lastMessage) && typeof lastMessage.content === 'string' ? lastMessage.content.trim() : '';
    if (!question) return json({ detail: '请先输入问题' }, 400);

    const answer = mockAssistantAnswer(question);
    const chunks: string[] = [];
    for (let index = 0; index < answer.length; index += 24) {
      chunks.push(answer.slice(index, index + 24));
    }
    const events = [
      'data: ' + JSON.stringify({ type: 'start', mode: 'kb', model: 'local-kb' }),
      ...chunks.map((text) => 'data: ' + JSON.stringify({ type: 'delta', text })),
      'data: ' + JSON.stringify({ type: 'done' }),
    ];
    return new HttpResponse(events.join('\n\n') + '\n\n', {
      status: 200,
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache',
      },
    });
  }),
      ]),

  // ---------- Django 兼容层 ----------
  http.get(/\/django\/api\/alerts\/list\/$/, () => {
    if (!requireUser()) return unauthorized();
    const alerts = [...db.alerts].sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
    );
    return json({
      status: 'success',
      count: alerts.length,
      unread: alerts.filter((alert) => !alert.is_read).length,
      alerts,
    });
  }),

  http.post(/\/django\/api\/alerts\/read\/$/, async ({ request }) => {
    if (!requireUser()) return unauthorized();
    const body = await readBody(request);
    const alertId = Number(body.alert_id);
    let updated = 0;
    db.alerts = db.alerts.map((alert) => {
      if (alert.id === alertId && !alert.is_read) {
        updated = 1;
        return { ...alert, is_read: true };
      }
      return alert;
    });
    return json({
      status: 'success',
      updated,
      unread: db.alerts.filter((alert) => !alert.is_read).length,
    });
  }),

  http.post(/\/django\/api\/alerts\/settings\/$/, async ({ request }) => {
    if (!requireUser()) return unauthorized();
    const body = await readBody(request);
    const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;
    if (typeof body.dnd_start === 'string' && body.dnd_start !== '' && !timePattern.test(body.dnd_start)) {
      return json({ error: '时间格式应为 HH:MM' }, 400);
    }
    if (typeof body.dnd_end === 'string' && body.dnd_end !== '' && !timePattern.test(body.dnd_end)) {
      return json({ error: '时间格式应为 HH:MM' }, 400);
    }
    if (typeof body.email_enabled === 'boolean') {
      db.alertSettings.email_enabled = body.email_enabled;
    }
    if (typeof body.dnd_start === 'string') db.alertSettings.dnd_start = body.dnd_start;
    if (typeof body.dnd_end === 'string') db.alertSettings.dnd_end = body.dnd_end;
    return json({ status: 'success', settings: db.alertSettings });
  }),

  http.get(/\/django\/api\/feedback\/$/, () => {
    if (!requireUser()) return unauthorized();
    return json({ status: 'success', items: db.feedback });
  }),

  http.post(/\/django\/api\/feedback\/$/, async ({ request }) => {
    if (!requireUser()) return unauthorized();
    const body = await readBody(request);
    const kinds = ['effect', 'symptom', 'followup', 'other'];
    const kind = typeof body.kind === 'string' ? body.kind : '';
    const content = typeof body.content === 'string' ? body.content.trim() : '';
    if (!kinds.includes(kind)) {
      return json({ status: 'error', message: '反馈类型不合法' }, 400);
    }
    if (!content || content.length > 1000) {
      return json({ status: 'error', message: '反馈内容必填且不超过 1000 字' }, 400);
    }
    const relatedId =
      typeof body.related_id === 'number' && Number.isFinite(body.related_id)
        ? body.related_id
        : null;
    const item = {
      id: db.nextFeedbackId,
      kind: kind as 'effect' | 'symptom' | 'followup' | 'other',
      content,
      related_id: relatedId,
      created_at: new Date().toISOString(),
    };
    db.nextFeedbackId += 1;
    db.feedback = [item, ...db.feedback];
    return json({ status: 'success', id: item.id, message: '反馈已记录' });
  }),

  http.get(/\/django\/api\/records\/export\/$/, () => {
    if (!requireUser()) return unauthorized();
    const csv =
      '\uFEFF记录类型,时间,数值(mg/dL),检测结果,风险等级,概率,建议\n' +
      `血糖,${new Date().toISOString()},115,预测最低 5.1 mmol/L,LOW,18.0%,保持规律监测\n`;
    return new HttpResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="health_records.csv"',
      },
    });
  }),
];
