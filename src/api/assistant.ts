import { http } from './client';
import { EP } from './endpoints';
import type {
  AssistantChatMessage,
  AssistantMode,
  AssistantStatus,
  AssistantStreamEvent,
} from '@/types/assistant';

export interface AssistantChatPayload {
  messages: AssistantChatMessage[];
  page: string;
}

export interface ChatStreamHandlers {
  onStart?: (info: { mode: AssistantMode; model: string }) => void;
  onDelta: (text: string) => void;
  onError: (message: string) => void;
  onDone: () => void;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/** 把后端返回的 JSON 错误体归一成一句中文提示。 */
async function readErrorDetail(response: Response): Promise<string> {
  try {
    const data: unknown = await response.json();
    if (isRecord(data)) {
      const detail = data.detail ?? data.message ?? data.error;
      if (typeof detail === 'string' && detail.trim()) return detail;
    }
  } catch {
    // 非 JSON 错误体（反向代理返回 HTML 等），落到下面的兜底文案
  }
  if (response.status === 401) return '登录状态已失效，请重新登录后再试';
  if (response.status === 429) return '提问过于频繁，请稍后再试';
  return `助手服务暂时不可用（HTTP ${response.status}）`;
}

/** 解析单条 SSE 事件块，形状不合法时返回 null。 */
function parseEvent(line: string): AssistantStreamEvent | null {
  const trimmed = line.trim();
  if (!trimmed.startsWith('data:')) return null;
  const raw = trimmed.slice(5).trim();
  if (!raw) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(data)) return null;
  if (data.type === 'start') {
    const mode: AssistantMode = data.mode === 'llm' ? 'llm' : 'kb';
    return { type: 'start', mode, model: typeof data.model === 'string' ? data.model : '' };
  }
  if (data.type === 'delta' && typeof data.text === 'string') {
    return { type: 'delta', text: data.text };
  }
  if (data.type === 'error') {
    return {
      type: 'error',
      message: typeof data.message === 'string' ? data.message : '助手回复中断，请稍后再试',
    };
  }
  if (data.type === 'done') return { type: 'done' };
  return null;
}

/**
 * 流式问答：用 fetch 读 SSE（client.call 无法增量读取）。
 * 调用方负责在卸载时 abort，避免组件销毁后继续 setState。
 */
export async function streamAssistantReply(
  payload: AssistantChatPayload,
  handlers: ChatStreamHandlers,
  signal?: AbortSignal,
): Promise<void> {
  let response: Response;
  try {
    response = await fetch(EP.assistantChat, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
        Accept: 'text/event-stream',
      },
      body: JSON.stringify({ ...payload, stream: true }),
      signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return;
    handlers.onError('网络连接失败，请检查网络后重试');
    return;
  }

  if (!response.ok || !response.body) {
    handlers.onError(await readErrorDetail(response));
    return;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let finished = false;

  const dispatch = (chunk: string) => {
    for (const line of chunk.split('\n')) {
      const event = parseEvent(line);
      if (!event) continue;
      if (event.type === 'start') handlers.onStart?.({ mode: event.mode, model: event.model });
      else if (event.type === 'delta') handlers.onDelta(event.text);
      else if (event.type === 'error') handlers.onError(event.message);
      else {
        finished = true;
        handlers.onDone();
      }
    }
  };

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let boundary = buffer.indexOf('\n\n');
      while (boundary >= 0) {
        dispatch(buffer.slice(0, boundary));
        buffer = buffer.slice(boundary + 2);
        boundary = buffer.indexOf('\n\n');
      }
    }
    if (buffer.trim()) dispatch(buffer);
  } catch (error) {
    if (!(error instanceof DOMException && error.name === 'AbortError')) {
      handlers.onError('回复中断，请稍后重试');
    }
    return;
  } finally {
    reader.releaseLock();
  }

  if (!finished) handlers.onDone();
}

export const assistantApi = {
  status: () => http.get<AssistantStatus>(EP.assistantStatus),
};
