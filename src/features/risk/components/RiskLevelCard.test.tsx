import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { CurrentState, Level } from '@/types/api';
import { LEVEL_TEXT } from '@/lib/constants';
import { RiskLevelCard } from './RiskLevelCard';

const DISCLAIMER = '筛查提示，不构成诊断；疑似需由医生判读';

function makeState(level: Level): CurrentState {
  const text = LEVEL_TEXT[level];
  if (level === 'unassessed') {
    return {
      level,
      level_text: text,
      set_at: null,
      reason: null,
      next_recheck_at: null,
      p30: null,
      ci: null,
      evidence_level: null,
      attributions: null,
      model_status: null,
      assessed_at: null,
      task: null,
      baseline: null,
    };
  }
  return {
    level,
    level_text: text,
    set_at: '2026-11-29T13:40:00+08:00',
    reason: '30 分钟风险概率 0.184 达中风险阈值',
    next_recheck_at: '2026-11-29T17:00:00+08:00',
    p30: 0.184,
    ci: [0.121, 0.268],
    evidence_level: 'weak',
    attributions: [],
    model_status: 'prior_uncalibrated',
    assessed_at: '2026-11-29T13:40:00+08:00',
    task: null,
    baseline: null,
  };
}

function renderCard(level: Level) {
  return render(
    <MemoryRouter>
      <RiskLevelCard state={makeState(level)} disclaimer={DISCLAIMER} />
    </MemoryRouter>,
  );
}

describe('RiskLevelCard', () => {
  it.each<Level>(['low', 'medium', 'high'])('%s 等级：文字与颜色双编码，p30 带未校准徽标', (level) => {
    renderCard(level);

    expect(screen.getAllByText(LEVEL_TEXT[level]).length).toBeGreaterThan(0);
    expect(screen.getByText('18.4%')).toBeInTheDocument();
    expect(
      screen.getAllByText('模型未校准，仅用于筛查排序').length,
    ).toBeGreaterThan(0);
    expect(screen.getByText(DISCLAIMER)).toBeInTheDocument();
  });

  it('未评估是独立空态，绝不能显示成低风险', () => {
    renderCard('unassessed');

    expect(screen.getByText('尚未评估')).toBeInTheDocument();
    expect(screen.queryByText('低风险')).not.toBeInTheDocument();
    expect(screen.queryByText('18.4%')).not.toBeInTheDocument();
  });
});
