import { useRef, useState } from 'react';
import { FileUp } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Field';
import { ECG_COPY } from '../copy';
import {
  maxAbsInMv,
  parseSamplesFromText,
  validateEcgInput,
  type EcgUnit,
} from '../parse';
import type { EcgUploadPayload } from '@/api/ecg';
import { cn } from '@/lib/cn';
import { formatNumber, round } from '@/lib/units';

interface EcgUploaderProps {
  onUpload: (payload: EcgUploadPayload) => void;
  isPending: boolean;
  serverError?: string;
}

interface ChecklistState {
  sit: boolean;
  electrode: boolean;
  quiet: boolean;
}

function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(reader.error ?? new Error('文件读取失败'));
    reader.readAsText(file);
  });
}

export function EcgUploader({ onUpload, isPending, serverError }: EcgUploaderProps) {
  const [fileName, setFileName] = useState('');
  const [sampleCount, setSampleCount] = useState(0);
  const [sampleRate, setSampleRate] = useState('500');
  const [unit, setUnit] = useState<EcgUnit>('mV');
  const [isParsing, setIsParsing] = useState(false);
  const [localError, setLocalError] = useState<string | undefined>();
  const [checklist, setChecklist] = useState<ChecklistState>({
    sit: false,
    electrode: false,
    quiet: false,
  });
  // 守则 6.5：大数组不进 React state（避免反复 set 与无意义渲染）
  const samplesRef = useRef<number[]>([]);

  const rateNumber = Number(sampleRate);
  const duration = rateNumber > 0 ? sampleCount / rateNumber : 0;
  const allChecked = checklist.sit && checklist.electrode && checklist.quiet;

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setIsParsing(true);
    setLocalError(undefined);
    try {
      const text = await readFileAsText(file);
      const samples = parseSamplesFromText(text);
      samplesRef.current = samples;
      setFileName(file.name);
      setSampleCount(samples.length);
      if (samples.length === 0) {
        setLocalError('没有解析到有效的波形采样点，请检查文件格式');
      }
    } catch {
      samplesRef.current = [];
      setSampleCount(0);
      setLocalError('文件读取失败，请重试或更换文件');
    } finally {
      setIsParsing(false);
    }
  };

  const handleSubmit = () => {
    const samples = samplesRef.current;
    const validation = validateEcgInput({
      sampleCount: samples.length,
      sampleRate: rateNumber,
      durationSeconds: duration,
      unit,
      maxAbsMv: maxAbsInMv(samples, unit),
    });
    if (!validation.ok) {
      setLocalError(validation.message);
      return;
    }
    setLocalError(undefined);
    onUpload({
      samples,
      sample_rate: rateNumber,
      unit,
      duration_s: round(duration, 1),
      source: 'manual',
    });
  };

  return (
    <div className="space-y-4">
      <Field
        label={ECG_COPY.fileLabel}
        htmlFor="ecg-file"
        hint={ECG_COPY.fileHint}
        required
      >
        <label
          htmlFor="ecg-file"
          className={cn(
            'flex min-h-[108px] w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-border bg-surface px-4 py-4 text-center transition',
            'hover:border-accent-200 hover:bg-accent-50',
            (isPending || isParsing) && 'cursor-not-allowed opacity-60',
          )}
        >
          <FileUp className="h-6 w-6 text-accent-700" aria-hidden />
          <span className="text-sm font-medium text-text-primary">
            {fileName ? '重新选择波形文件' : '点击选择波形文件'}
          </span>
          <span className="text-xs text-text-secondary">单导联波形 · 10–120 秒</span>
          <input
            id="ecg-file"
            type="file"
            accept=".csv,.txt,.json,text/plain,application/json"
            disabled={isPending || isParsing}
            onChange={(event) => {
              const file = event.target.files?.[0];
              void handleFile(file);
              event.target.value = '';
            }}
            className="sr-only"
          />
        </label>
      </Field>

      {isParsing && <p className="text-sm text-text-secondary">{ECG_COPY.parsing}…</p>}

      {fileName && sampleCount > 0 && (
        <p className="text-sm text-text-secondary">
          已读取 {fileName}：{sampleCount} 个采样点，按当前采样率约 {formatNumber(duration, 1)} 秒。
        </p>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <Field
          label={ECG_COPY.sampleRateLabel}
          htmlFor="sample-rate"
          hint={ECG_COPY.sampleRateHint}
          required
        >
          <Input
            id="sample-rate"
            type="number"
            inputMode="numeric"
            min={100}
            max={1000}
            value={sampleRate}
            disabled={isPending}
            onChange={(event) => setSampleRate(event.target.value)}
          />
        </Field>

        <Field label={ECG_COPY.unitLabel} htmlFor="ecg-unit" required>
          <select
            id="ecg-unit"
            value={unit}
            disabled={isPending}
            onChange={(event) => setUnit(event.target.value as EcgUnit)}
            className="tap-target w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-base"
          >
            <option value="mV">mV（毫伏）</option>
            <option value="uV">uV（微伏）</option>
            <option value="V">V（伏）</option>
          </select>
        </Field>
      </div>

      <fieldset disabled={isPending} className="rounded-lg border border-border p-3">
        <legend className="px-1 text-base font-medium">{ECG_COPY.checklistTitle}</legend>
        <div className="space-y-2">
          {(
            [
              ['sit', ECG_COPY.checklistSit],
              ['electrode', ECG_COPY.checklistElectrode],
              ['quiet', ECG_COPY.checklistQuiet],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="flex min-h-[44px] items-center gap-3 text-base">
              <input
                type="checkbox"
                checked={checklist[key]}
                onChange={(event) =>
                  setChecklist((prev) => ({ ...prev, [key]: event.target.checked }))
                }
                className="h-6 w-6 shrink-0 accent-[var(--focus)]"
              />
              {label}
            </label>
          ))}
        </div>
      </fieldset>

      {(localError || serverError) && (
        <p role="alert" className="text-sm text-risk-high">
          {localError || serverError}
        </p>
      )}

      {!allChecked && (
        <p className="text-sm text-text-secondary">请先确认全部采集条件，再开始分析。</p>
      )}

      <Button
        type="button"
        size="lg"
        fullWidth
        leftIcon={<FileUp className="h-5 w-5" aria-hidden />}
        onClick={handleSubmit}
        isLoading={isPending}
        disabled={isPending || isParsing || sampleCount === 0 || !allChecked}
      >
        {ECG_COPY.submit}
      </Button>
    </div>
  );
}
