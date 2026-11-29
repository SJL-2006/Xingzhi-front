import { http } from './client';
import { EP } from './endpoints';
import type {
  CurrentState,
  RiskAssessResult,
  RiskConfig,
  RiskConfigUpdateResult,
  RiskHistory,
  RiskProfile,
  RiskProfilePayload,
} from '@/types/api';

export interface RiskCurrentResult {
  status: string;
  state: CurrentState;
  disclaimer: string;
}

export interface RiskAssessPayload {
  samples?: { t?: string | number; value: number }[];
  unit?: 'mmol/L' | 'mg/dL';
  hr_context?: { heart_rate: number; rmssd_ms: number };
  red_flags?: string[];
  weak_evidence?: string[];
  ecg_conclusion?: 'normal' | 'inconclusive' | 'suspected_af';
  persist?: boolean;
}

export const riskApi = {
  assess: (payload: RiskAssessPayload) =>
    http.post<RiskAssessResult>(EP.riskAssess, payload),

  current: () => http.get<RiskCurrentResult>(EP.riskCurrent),

  history: (hours: number) => http.get<RiskHistory>(EP.riskHistory(hours)),

  getConfig: () => http.get<{ status: string; config: RiskConfig }>(EP.riskConfig),

  updateConfig: (patch: Partial<RiskConfig>) =>
    http.put<RiskConfigUpdateResult>(EP.riskConfig, patch),

  getProfile: () => http.get<{ status: string; profile: RiskProfile }>(EP.riskProfile),

  updateProfile: (payload: RiskProfilePayload) =>
    http.put<{ status: string; profile: RiskProfile }>(EP.riskProfile, payload),
};
