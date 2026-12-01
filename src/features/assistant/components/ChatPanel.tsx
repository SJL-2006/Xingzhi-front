import { Mic, MicOff, Send, Trash2, Volume2, VolumeX, Loader2 } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { streamAssistantReply } from '@/api/assistant';
import { cn } from '@/lib/cn';
import {
  createRecognizer,
  speak,
  stopSpeaking,
  voiceSupport,
  voiceUnavailableReason,
  type Recognizer,
} from '@/services/voice';
import type { AssistantChatMessage, AssistantMode } from '@/types/assistant';

interface ChatBubble {
  id: number;
  role: 'user' | 'assistant';
  content: string;
  /** 正在流式输出 */
  streaming?: boolean;
  /** 出错占位 */
  failed?: boolean;
}

interface ChatPanelProps {
  mode: AssistantMode;
  modelName: string;
  suggestions: string[];
  page: string;
}

const MAX_HISTORY = 10;

const WELCOME =
  '你好，我是小知，这个系统的健康助手。你可以问我血糖、心电、风险等级、复核计划怎么用，也可以问我今天该注意什么。';

export function ChatPanel({ mode, modelName, suggestions, page }: ChatPanelProps) {
  const [bubbles, setBubbles] = useState<ChatBubble[]>([]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [ttsOn, setTtsOn] = useState(true);
  const [error, setError] = useState('');

  const nextId = useRef(1);
  const abortRef = useRef<AbortController | null>(null);
  const recognizerRef = useRef<Recognizer | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const support = voiceSupport();
  const voiceHint = voiceUnavailableReason(support);

  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [bubbles]);

  useEffect(
    () => () => {
      abortRef.current?.abort();
      recognizerRef.current?.abort();
      stopSpeaking();
    },
    [],
  );

  const patchBubble = useCallback((id: number, updater: (bubble: ChatBubble) => ChatBubble) => {
    setBubbles((previous) => previous.map((bubble) => (bubble.id === id ? updater(bubble) : bubble)));
  }, []);

  const send = useCallback(
    (raw: string) => {
      const content = raw.trim();
      if (!content || busy) return;

      const history: AssistantChatMessage[] = [
        ...bubbles
          .filter((bubble) => !bubble.failed)
          .map((bubble) => ({ role: bubble.role, content: bubble.content })),
        { role: 'user' as const, content },
      ].slice(-MAX_HISTORY);
      // 后端要求最后一条必须是 user，且总条数不超过 10
      while (history.length > 0 && history[history.length - 1]?.role !== 'user') history.pop();

      const userId = nextId.current++;
      const replyId = nextId.current++;
      setBubbles((previous) => [
        ...previous,
        { id: userId, role: 'user', content },
        { id: replyId, role: 'assistant', content: '', streaming: true },
      ]);
      setDraft('');
      setError('');
      setBusy(true);
      stopSpeaking();

      const controller = new AbortController();
      abortRef.current = controller;
      let accumulated = '';

      void streamAssistantReply(
        { messages: history, page },
        {
          onDelta: (text) => {
            accumulated += text;
            patchBubble(replyId, (bubble) => ({ ...bubble, content: accumulated }));
          },
          onError: (message) => {
            setError(message);
            patchBubble(replyId, (bubble) => ({
              ...bubble,
              streaming: false,
              failed: bubble.content.trim().length === 0,
              content: bubble.content || '这次没答上来，请稍后再问一次。',
            }));
          },
          onDone: () => {
            patchBubble(replyId, (bubble) => ({ ...bubble, streaming: false }));
            if (ttsOn && accumulated.trim()) speak(accumulated);
          },
        },
        controller.signal,
      ).finally(() => {
        abortRef.current = null;
        setBusy(false);
        patchBubble(replyId, (bubble) => ({ ...bubble, streaming: false }));
      });
    },
    [bubbles, busy, page, patchBubble, ttsOn],
  );

  const stop = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setBusy(false);
    setBubbles((previous) => previous.map((bubble) => ({ ...bubble, streaming: false })));
  }, []);

  const toggleMic = useCallback(() => {
    if (listening) {
      recognizerRef.current?.stop();
      return;
    }
    setError('');
    const recognizer = createRecognizer({
      onStart: () => setListening(true),
      onPartial: (text) => setDraft(text),
      onFinal: (text) => {
        setDraft((previous) => (previous.trim() ? previous : text));
      },
      onError: (message) => setError(message),
      onEnd: () => {
        setListening(false);
        recognizerRef.current = null;
      },
    });
    if (!recognizer) {
      setError(voiceHint || '当前环境无法使用语音输入，请改用文字输入');
      return;
    }
    recognizerRef.current = recognizer;
    recognizer.start();
  }, [listening, voiceHint]);

  const clear = useCallback(() => {
    abortRef.current?.abort();
    setBubbles([]);
    setError('');
    setDraft('');
    stopSpeaking();
  }, []);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div
        ref={listRef}
        className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4"
        aria-live="polite"
      >
        <div className="flex items-start gap-2">
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-accent-500 to-accent-800 text-sm font-bold text-white">
            知
          </span>
          <div className="max-w-[85%] rounded-2xl rounded-tl-md border border-border bg-surface-muted px-3.5 py-2.5 text-sm leading-relaxed text-text-primary">
            {WELCOME}
            {mode === 'kb' ? (
              <p className="mt-1.5 text-xs text-text-secondary">
                当前为本地知识库模式（未配置大模型密钥），答复范围限于系统使用说明。
              </p>
            ) : (
              <p className="mt-1.5 text-xs text-text-secondary">
                已接入在线模型 {modelName || 'qwen-plus'}，答复基于你的健康数据摘要生成，仅供健康参考。
              </p>
            )}
          </div>
        </div>

        {bubbles.length === 0 && suggestions.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-1">
            {suggestions.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => send(item)}
                disabled={busy}
                className="rounded-full border border-accent-200 bg-accent-50 px-3 py-1.5 text-xs text-accent-700 transition hover:bg-accent-100 disabled:opacity-60"
              >
                {item}
              </button>
            ))}
          </div>
        )}

        {bubbles.map((bubble) =>
          bubble.role === 'user' ? (
            <div key={bubble.id} className="flex justify-end">
              <div className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-tr-md bg-gradient-to-r from-accent-600 to-accent-700 px-3.5 py-2.5 text-sm leading-relaxed text-white">
                {bubble.content}
              </div>
            </div>
          ) : (
            <div key={bubble.id} className="flex items-start gap-2">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-accent-100 to-accent-200 text-sm font-bold text-accent-800">
                知
              </span>
              <div
                className={cn(
                  'max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-tl-md border px-3.5 py-2.5 text-sm leading-relaxed',
                  bubble.failed
                    ? 'border-risk-high/30 bg-risk-high/5 text-risk-high'
                    : 'border-border bg-surface-muted text-text-primary',
                )}
              >
                {bubble.content}
                {bubble.streaming && (
                  <span className="ml-1 inline-flex items-center gap-1 text-xs text-text-secondary">
                    <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
                    正在回答
                  </span>
                )}
              </div>
            </div>
          ),
        )}
      </div>

      {error && (
        <p className="mx-4 mb-1 rounded-xl bg-risk-high/5 px-3 py-2 text-xs text-risk-high">{error}</p>
      )}

      <div className="border-t border-border px-3 pb-3 pt-2.5">
        <div className="flex items-end gap-2">
          <textarea
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                send(draft);
              }
            }}
            rows={2}
            maxLength={2000}
            placeholder={listening ? '正在听，请说话…' : '问点什么，比如「今天风险等级是什么意思」'}
            aria-label="提问内容"
            className="max-h-32 min-h-[52px] flex-1 resize-none rounded-xl border border-border bg-surface px-3 py-2 text-sm text-text-primary outline-none transition placeholder:text-text-secondary/70 focus:border-accent-500"
          />
          <button
            type="button"
            onClick={toggleMic}
            disabled={!support.asr}
            title={support.asr ? (listening ? '停止语音输入' : '语音输入') : voiceHint}
            aria-label={listening ? '停止语音输入' : '语音输入'}
            className={cn(
              'tap-target flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-xl border transition',
              listening
                ? 'border-risk-high bg-risk-high text-white'
                : 'border-border bg-surface text-text-secondary hover:bg-surface-muted',
              !support.asr && 'cursor-not-allowed opacity-50',
            )}
          >
            {listening ? <MicOff className="h-5 w-5" aria-hidden /> : <Mic className="h-5 w-5" aria-hidden />}
          </button>
          {busy ? (
            <button
              type="button"
              onClick={stop}
              className="tap-target flex h-[52px] shrink-0 items-center gap-1 rounded-xl border border-border bg-surface px-3 text-sm text-text-primary hover:bg-surface-muted"
            >
              停止
            </button>
          ) : (
            <button
              type="button"
              onClick={() => send(draft)}
              disabled={!draft.trim()}
              aria-label="发送"
              className="tap-target flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-xl bg-gradient-to-r from-accent-600 to-accent-700 text-white transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Send className="h-5 w-5" aria-hidden />
            </button>
          )}
        </div>

        <div className="mt-1.5 flex items-center justify-between text-[11px] text-text-secondary">
          <span>Enter 发送 · Shift+Enter 换行</span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                if (ttsOn) stopSpeaking();
                setTtsOn((value) => !value);
              }}
              title={support.tts ? (ttsOn ? '关闭语音播报' : '开启语音播报') : '当前浏览器不支持语音播报'}
              aria-label={ttsOn ? '关闭语音播报' : '开启语音播报'}
              aria-pressed={ttsOn}
              className="flex items-center gap-1 rounded-lg px-2 py-1 hover:bg-surface-muted"
            >
              {ttsOn ? <Volume2 className="h-3.5 w-3.5" aria-hidden /> : <VolumeX className="h-3.5 w-3.5" aria-hidden />}
              播报
            </button>
            <button
              type="button"
              onClick={clear}
              title="清空对话"
              className="flex items-center gap-1 rounded-lg px-2 py-1 hover:bg-surface-muted"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden />
              清空
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
