import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { GlucoseInputForm } from './GlucoseInputForm';

describe('GlucoseInputForm（react-hook-form ref 回归）', () => {
  it('输入合法血糖后提交数值', async () => {
    const onSubmit = vi.fn();
    render(<GlucoseInputForm onSubmit={onSubmit} isPending={false} cooldownSeconds={0} />);

    await userEvent.type(screen.getByLabelText(/血糖值/), '6.4');
    await userEvent.click(screen.getByRole('button', { name: '提交血糖' }));

    expect(onSubmit).toHaveBeenCalledWith(6.4);
  });

  it('超出 2.2–33.3 时本地拦截，不发请求', async () => {
    const onSubmit = vi.fn();
    render(<GlucoseInputForm onSubmit={onSubmit} isPending={false} cooldownSeconds={0} />);

    await userEvent.type(screen.getByLabelText(/血糖值/), '100');
    await userEvent.click(screen.getByRole('button', { name: '提交血糖' }));

    expect(
      screen.getByText('血糖值需在 2.2–33.3 mmol/L 之间'),
    ).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
