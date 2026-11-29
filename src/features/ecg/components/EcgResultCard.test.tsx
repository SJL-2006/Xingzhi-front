import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import type { EcgUploadResult } from '@/types/api';
import { EcgResultCard } from './EcgResultCard';

const DISCLAIMER = '筛查提示，不构成诊断；疑似需由医生判读';

const analyzedResult: EcgUploadResult = {
  ok: true,
  status: 'analyzed',
  record_id: 41,
  conclusion: 'normal',
  conclusion_text: '未见明显节律异常',
  quality: { score: 88, flags: [], ok: true },
  af_probability: 0.06,
  heart_rate: 72,
  message: '未见明显节律异常（筛查结果，不能替代医生判读）',
  hv: {
    count: 34,
    mean_hr: 72,
    sdnn_ms: 41.2,
    rmssd_ms: 38.7,
    pnn50: 12.5,
    rr_cv: 0.052,
    irregular_beat_ratio: 0.03,
  },
  baseline_comparison: {
    available: true,
    conclusion: 'normal',
    confidence: 0.55,
    rr_deviation: 0.04,
    morph_similarity: 0.93,
    message: '与个人基线基本一致',
  },
  model_status: 'screening_rule_based',
  algorithm_version: 'ecg-pipeline-2026.11-v1',
  disclaimer: DISCLAIMER,
  baseline: null,
};

const rejectedResult: EcgUploadResult = {
  ...analyzedResult,
  ok: false,
  status: 'rejected',
  conclusion: 'inconclusive',
  conclusion_text: '无法判断',
  quality: { score: 41, flags: ['flatline'], ok: false },
  af_probability: null,
  heart_rate: null,
  hv: null,
  message: '波形质量不足（噪声过大；基线漂移严重），请检查电极后重测',
  baseline_comparison: {
    available: false,
    conclusion: 'inconclusive',
    confidence: 0,
    rr_deviation: null,
    morph_similarity: null,
    message: '尚无个人参考基线',
  },
};

function renderResult(result: EcgUploadResult, onSetBaseline = vi.fn()) {
  render(
    <MemoryRouter>
      <EcgResultCard
        result={result}
        onSetBaseline={onSetBaseline}
        isBaselinePending={false}
        onRetest={vi.fn()}
      />
    </MemoryRouter>,
  );
  return onSetBaseline;
}

describe('EcgResultCard', () => {
  it('200 analyzed：展示结论、心率、基线按钮与 disclaimer', async () => {
    const onSetBaseline = renderResult(analyzedResult);

    expect(screen.getAllByText('未见明显节律异常').length).toBeGreaterThan(0);
    expect(screen.getAllByText(/72/).length).toBeGreaterThan(0);
    expect(screen.getByText(DISCLAIMER)).toBeInTheDocument();
    expect(screen.getByText(/与基线比对/)).toBeInTheDocument();

    const button = screen.getByRole('button', { name: '设为个人参考基线' });
    await userEvent.click(button);
    expect(onSetBaseline).toHaveBeenCalledTimes(1);
  });

  it('422 rejected：展示质量 flags、重测按钮，不提供设为基线', () => {
    renderResult(rejectedResult);

    expect(screen.getByText('本次波形质量不足，结果不可靠，请按提示检查后重测。')).toBeInTheDocument();
    expect(screen.getByText('信号近乎平线')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '重新测量' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '设为个人参考基线' })).not.toBeInTheDocument();
  });
});
