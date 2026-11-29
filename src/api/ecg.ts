import { http } from './client';
import { EP } from './endpoints';
import type {
  EcgAnalyzeResult,
  EcgBaselineResult,
  EcgRecordDetail,
  EcgUploadResult,
  EcgWaveform,
} from '@/types/api';

export interface EcgUploadPayload {
  samples: number[];
  sample_rate: number;
  unit?: 'mV' | 'uV' | 'V';
  device_id?: string;
  sampled_at?: string;
  duration_s?: number;
  lead_count?: number;
  source?: 'manual' | 'device' | 'demo';
  notes?: string;
}

export const ecgApi = {
  // 200 与 422 都可能是业务结果，两者都要解析（守则 6.3）
  upload: (payload: EcgUploadPayload) =>
    http.post<EcgUploadResult>(EP.ecgUpload, payload, { acceptStatus: [422] }),

  detail: (id: number | string) => http.get<EcgRecordDetail>(EP.ecgDetail(id)),

  waveform: (id: number | string) => http.get<EcgWaveform>(EP.ecgWaveform(id)),

  analyze: (id: number | string) => http.post<EcgAnalyzeResult>(EP.ecgAnalyze(id)),

  // 拒绝时返回 400 + {ok:false,message}，属于业务结果
  setBaseline: (id: number | string) =>
    http.post<EcgBaselineResult>(EP.ecgBaseline(id), undefined, { acceptStatus: [400] }),
};
