import { Info, ShieldAlert } from 'lucide-react';
import { Badge } from './Badge';

/**
 * p30 数字旁必须出现的「未校准」徽标（守则 3.2 / 接口文档 7.1）。
 * 单独一个百分比不允许出现在任何界面。
 */
export function UncalibratedBadge() {
  return (
    <Badge tone="warning">
      <Info className="h-4 w-4" aria-hidden />
      模型未校准，仅用于筛查排序
    </Badge>
  );
}

/**
 * 免责声明：原样展示接口返回的 disclaimer，禁止改写（守则 3.2 / 接口文档 12.4）。
 */
export function Disclaimer({ text }: { text: string | null | undefined }) {
  if (!text) return null;
  return (
    <p className="mt-3 flex items-start gap-2 text-sm text-text-secondary">
      <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <span>{text}</span>
    </p>
  );
}
