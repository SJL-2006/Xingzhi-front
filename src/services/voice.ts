// 语音输入（Web Speech Recognition）与语音播报（speechSynthesis）封装。
// 约束：两者都要求安全上下文（https 或 localhost）；HTTP 访问时浏览器直接禁用，调用方需降级为文字输入。
// 参考膳时·控糖管家 speechService 的音色打分思路，但不做录音上传（v1 不用服务端 ASR）。

interface SpeechAlternativeLike {
  transcript: string;
}

interface SpeechResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechAlternativeLike;
}

interface SpeechResultListLike {
  length: number;
  [index: number]: SpeechResultLike;
}

interface SpeechResultEventLike {
  resultIndex: number;
  results: SpeechResultListLike;
}

interface SpeechErrorEventLike {
  error?: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onstart: (() => void) | null;
  onresult: ((event: SpeechResultEventLike) => void) | null;
  onerror: ((event: SpeechErrorEventLike) => void) | null;
  onend: (() => void) | null;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

interface SpeechWindow extends Window {
  SpeechRecognition?: SpeechRecognitionCtor;
  webkitSpeechRecognition?: SpeechRecognitionCtor;
}

function speechWindow(): SpeechWindow | null {
  return typeof window === 'undefined' ? null : (window as SpeechWindow);
}

function recognitionCtor(): SpeechRecognitionCtor | null {
  const w = speechWindow();
  if (!w) return null;
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export interface VoiceSupport {
  /** 语音识别（麦克风）可用 */
  asr: boolean;
  /** 语音播报可用 */
  tts: boolean;
  /** 是否安全上下文（https / localhost） */
  secure: boolean;
}

export function voiceSupport(): VoiceSupport {
  const secure = typeof window !== 'undefined' && window.isSecureContext;
  const tts = typeof window !== 'undefined' && 'speechSynthesis' in window;
  return { asr: secure && recognitionCtor() !== null, tts, secure };
}

/** 语音输入不可用的原因，用于界面提示。 */
export function voiceUnavailableReason(support: VoiceSupport): string {
  if (!support.secure) return '语音需要 HTTPS 或 localhost 访问，当前页面已降级为文字输入';
  if (!support.asr) return '当前浏览器不支持语音识别，请使用文字输入';
  return '';
}

const ERROR_TEXT: Record<string, string> = {
  'not-allowed': '麦克风权限被拒绝，请在浏览器设置中允许后重试',
  'service-not-allowed': '浏览器未授权语音服务，请改用文字输入',
  'no-speech': '没有听到声音，请靠近麦克风再说一次',
  'audio-capture': '未检测到麦克风设备',
  network: '语音识别网络异常，请稍后再试',
  aborted: '',
};

export interface RecognizerHandlers {
  /** 实时识别的中间结果（边说边出） */
  onPartial?: (text: string) => void;
  /** 一句话识别完成 */
  onFinal?: (text: string) => void;
  onError?: (message: string) => void;
  onStart?: () => void;
  onEnd?: () => void;
}

export interface Recognizer {
  start: () => void;
  stop: () => void;
  abort: () => void;
}

/** 创建一次性中文识别器；不支持时返回 null。 */
export function createRecognizer(handlers: RecognizerHandlers): Recognizer | null {
  const Ctor = recognitionCtor();
  if (!Ctor || !voiceSupport().secure) return null;

  const recognition = new Ctor();
  recognition.lang = 'zh-CN';
  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;

  recognition.onstart = () => handlers.onStart?.();
  recognition.onresult = (event) => {
    let finalText = '';
    let partialText = '';
    for (let index = event.resultIndex; index < event.results.length; index += 1) {
      const result = event.results[index];
      if (!result) continue;
      const alternative = result[0];
      const transcript = alternative?.transcript ?? '';
      if (!transcript) continue;
      if (result.isFinal) finalText += transcript;
      else partialText += transcript;
    }
    if (partialText) handlers.onPartial?.(partialText);
    if (finalText) handlers.onFinal?.(finalText);
  };
  recognition.onerror = (event) => {
    const key = event.error ?? '';
    const message = ERROR_TEXT[key];
    // aborted 是用户主动停止，不算错误
    if (key === 'aborted') return;
    handlers.onError?.(message ?? '语音识别失败，请改用文字输入');
  };
  recognition.onend = () => handlers.onEnd?.();

  const safe = (action: () => void) => {
    try {
      action();
    } catch {
      handlers.onError?.('语音识别启动失败，请改用文字输入');
    }
  };

  return {
    start: () => safe(() => recognition.start()),
    stop: () => safe(() => recognition.stop()),
    abort: () => safe(() => recognition.abort()),
  };
}

let cachedVoices: SpeechSynthesisVoice[] = [];

function refreshVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  const voices = window.speechSynthesis.getVoices();
  if (voices.length > 0) cachedVoices = voices;
  return cachedVoices;
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  // 首次调用 getVoices 常为空，等 voiceschanged 再取一次
  refreshVoices();
  window.speechSynthesis.addEventListener?.('voiceschanged', () => {
    refreshVoices();
  });
}

function voiceScore(voice: SpeechSynthesisVoice): number {
  const name = voice.name.toLowerCase();
  const lang = voice.lang.toLowerCase();
  let score = 0;
  if (lang.startsWith('zh')) score += 100;
  if (lang.startsWith('zh-cn')) score += 20;
  if (name.includes('natural') || name.includes('neural')) score += 100;
  if (name.includes('xiaoxiao') || name.includes('female')) score += 80;
  if (name.includes('male') || name.includes('男')) score -= 150;
  if (name.includes('espeak')) score -= 60;
  if (voice.localService) score += 10;
  return score;
}

function pickVoice(): SpeechSynthesisVoice | null {
  const voices = refreshVoices().filter((voice) => voice.lang.toLowerCase().startsWith('zh'));
  if (voices.length === 0) return null;
  return [...voices].sort((a, b) => voiceScore(b) - voiceScore(a))[0] ?? null;
}

export interface SpeakHandlers {
  onEnd?: () => void;
  onError?: (message: string) => void;
}

/** 播报一段文字；返回 false 表示当前环境不支持。新的播报会自动打断上一段。 */
export function speak(text: string, handlers: SpeakHandlers = {}): boolean {
  const content = text.trim();
  if (!content) return false;
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    handlers.onError?.('当前浏览器不支持语音播报');
    return false;
  }
  const synth = window.speechSynthesis;
  synth.cancel();
  const utterance = new SpeechSynthesisUtterance(content.slice(0, 1200));
  utterance.lang = 'zh-CN';
  utterance.rate = 1.05;
  utterance.pitch = 1;
  const voice = pickVoice();
  if (voice) utterance.voice = voice;
  utterance.onend = () => handlers.onEnd?.();
  utterance.onerror = (event) => {
    // cancel 触发的中断不当作错误提示
    if (event.error === 'interrupted' || event.error === 'canceled') return;
    handlers.onError?.('语音播报失败');
  };
  synth.speak(utterance);
  return true;
}

export function stopSpeaking(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
}

export function isSpeaking(): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
  return window.speechSynthesis.speaking;
}
