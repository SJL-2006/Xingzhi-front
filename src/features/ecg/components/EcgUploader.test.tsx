import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { EcgUploadPayload } from '@/api/ecg';
import { EcgUploader } from './EcgUploader';

function buildCsv(count = 5000): string {
  return Array.from({ length: count }, (_, index) => (Math.sin(index / 8) * 0.5).toFixed(3)).join(
    ',',
  );
}

async function uploadCsv(count = 5000) {
  // Field 的必填星号会进入可访问名称，这里用正则匹配标签前缀
  const input = screen.getByLabelText(/选择波形文件/);
  const file = new File([buildCsv(count)], 'ecg.csv', { type: 'text/csv' });
  await userEvent.upload(input, file);
  await screen.findByText(/已读取 ecg\.csv/);
}

async function checkAllConditions() {
  await userEvent.click(screen.getByLabelText('已静坐 5 分钟'));
  await userEvent.click(screen.getByLabelText('电极贴合良好'));
  await userEvent.click(screen.getByLabelText('采集时避免说话与移动'));
}

describe('EcgUploader', () => {
  it('本地校验通过后提交 samples / sample_rate / duration_s', async () => {
    const onUpload = vi.fn<(payload: EcgUploadPayload) => void>();
    render(<EcgUploader onUpload={onUpload} isPending={false} />);

    await uploadCsv(5000);
    await checkAllConditions();
    await userEvent.click(screen.getByRole('button', { name: '开始分析' }));

    expect(onUpload).toHaveBeenCalledTimes(1);
    const payload = onUpload.mock.calls[0]?.[0];
    expect(payload?.sample_rate).toBe(500);
    expect(payload?.samples).toHaveLength(5000);
    expect(payload?.duration_s).toBe(10);
    expect(payload?.unit).toBe('mV');
  });

  it('采样率不在 100–1000Hz 时就地提示，不发请求', async () => {
    const onUpload = vi.fn();
    render(<EcgUploader onUpload={onUpload} isPending={false} />);

    await uploadCsv(5000);

    const rateInput = screen.getByLabelText(/采样率（Hz）/);
    await userEvent.clear(rateInput);
    await userEvent.type(rateInput, '10');

    await checkAllConditions();
    await userEvent.click(screen.getByRole('button', { name: '开始分析' }));

    expect(screen.getByText('设备采样率不在支持范围（100–1000Hz）')).toBeInTheDocument();
    expect(onUpload).not.toHaveBeenCalled();
  });

  it('未确认全部采集条件时提交按钮不可用', async () => {
    render(<EcgUploader onUpload={vi.fn()} isPending={false} />);

    await uploadCsv(500);

    expect(screen.getByRole('button', { name: '开始分析' })).toBeDisabled();
  });
});
