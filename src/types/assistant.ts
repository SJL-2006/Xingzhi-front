// 智能助手（悬浮球）契约类型。字段名与后端 assistant_core.py / main.py 保持一致。
// 后端模块：D:/1/XingZhiBei-仓库/yc/glucose_prediction_system/backend/assistant_core.py

/** llm = 已接入大模型；kb = 未配置密钥，走本地知识库兜底 */
export type AssistantMode = 'llm' | 'kb';

export interface AssistantStatus {
  status: string;
  name: string;
  mode: AssistantMode;
  llm_configured: boolean;
  model: string;
  hourly_limit: number;
  suggestions: string[];
  disclaimer: string;
}

export type AssistantRole = 'user' | 'assistant';

export interface AssistantChatMessage {
  role: AssistantRole;
  content: string;
}

export type AssistantStreamEvent =
  | { type: 'start'; mode: AssistantMode; model: string }
  | { type: 'delta'; text: string }
  | { type: 'error'; message: string }
  | { type: 'done' };
