import { DJANGO_PREFIX, EP } from './endpoints';

// 统一请求出口（守则 6.2）：
// 1) 注入 X-Requested-With；2) Django 写请求注入 X-CSRFToken；3) 归一错误（401 / 302-HTML / 429 / 5xx / 网络）。

export type ApiFailKind =
  | 'auth'
  | 'forbidden'
  | 'notfound'
  | 'throttle'
  | 'server'
  | 'validation'
  | 'network';

export class ApiError extends Error {
  constructor(
    public kind: ApiFailKind,
    public status: number,
    message: string,
    public body?: unknown,
    public retryAfter?: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface CallOptions {
  method?: HttpMethod;
  body?: unknown;
  /**
   * 允许「HTTP 非 2xx 但 body 是业务结果」的状态码。
   * 心电上传 422、设基线 400 都属于业务结果，需解析而不是直接抛错（守则 6.3）。
   */
  acceptStatus?: number[];
}

let unauthorizedHandler: (() => void) | null = null;
let handlingUnauthorized = false;

/** 由应用启动时注册一次；用于清用户态 + 跳登录（只跳一次，守则 6.2）。 */
export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

/** 登录成功后调用，允许下一次 401 再触发跳转。 */
export function resetUnauthorizedGuard(): void {
  handlingUnauthorized = false;
}

function notifyUnauthorized(): void {
  if (handlingUnauthorized) return;
  handlingUnauthorized = true;
  unauthorizedHandler?.();
}

function readCsrf(): string {
  const match = document.cookie.match(/(?:^|; )csrftoken=([^;]+)/);
  return match?.[1] ? decodeURIComponent(match[1]) : '';
}

/** Django 写请求前确保 csrftoken 已下发（接口文档 2.2 / 10 章）。 */
export async function ensureCsrf(): Promise<void> {
  if (readCsrf()) return;
  try {
    await fetch(EP.csrfPrime, {
      credentials: 'include',
      headers: { 'X-Requested-With': 'XMLHttpRequest' },
    });
  } catch {
    // 拿不到 cookie 时后续写请求会返回 403，由调用方按服务端文案提示
  }
}

function isDjangoUrl(url: string): boolean {
  return url.startsWith(DJANGO_PREFIX);
}

function isWrite(method: HttpMethod): boolean {
  return method !== 'GET';
}

function defaultMessage(status: number): string {
  if (status === 401) return '未登录或会话已失效，请先登录';
  if (status === 403) return '没有权限执行该操作';
  if (status === 404) return '请求的资源不存在';
  if (status === 429) return '操作过于频繁，请稍后再试';
  if (status >= 500) return '服务暂时不可用，请稍后重试';
  return '请求失败（HTTP ' + status + '）';
}

function mapKind(status: number): ApiFailKind {
  if (status === 401) return 'auth';
  if (status === 403) return 'forbidden';
  if (status === 404) return 'notfound';
  if (status === 429) return 'throttle';
  if (status >= 500) return 'server';
  return 'validation';
}

function extractSeconds(message: string): number {
  const match = message.match(/(\d+)\s*秒/);
  return match?.[1] ? Number(match[1]) : 0;
}

function pickMessage(data: unknown, status: number): string {
  if (data && typeof data === 'object') {
    const record = data as Record<string, unknown>;
    for (const key of ['detail', 'message', 'error']) {
      const value = record[key];
      if (typeof value === 'string' && value.trim()) return value;
    }
  }
  return defaultMessage(status);
}

async function parseJson(res: Response): Promise<unknown> {
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) return null;
  try {
    return await res.json();
  } catch {
    return null;
  }
}

export async function call<T>(url: string, options: CallOptions = {}): Promise<T> {
  const method = options.method ?? 'GET';
  const headers = new Headers({ 'X-Requested-With': 'XMLHttpRequest' });

  let payload: BodyInit | undefined;
  if (options.body instanceof FormData) {
    payload = options.body;
  } else if (options.body !== undefined) {
    headers.set('Content-Type', 'application/json');
    payload = JSON.stringify(options.body);
  }

  if (isDjangoUrl(url) && isWrite(method)) {
    await ensureCsrf();
    const token = readCsrf();
    if (token) headers.set('X-CSRFToken', token);
  }

  let res: Response;
  try {
    res = await fetch(url, { method, headers, body: payload, credentials: 'include' });
  } catch {
    throw new ApiError('network', 0, '网络异常，请检查连接后重试');
  }

  const contentType = res.headers.get('content-type') || '';
  const isHtml = contentType.includes('text/html');
  const data = await parseJson(res);
  const accepted = options.acceptStatus?.includes(res.status) ?? false;

  // Django 未登录会 302 到 /login/，fetch 跟随后得到 HTML（HTTP 200）。
  // 守则 16.2：响应不是 JSON 即视为登录失效，禁止当成成功数据。
  if (isHtml && (res.redirected || res.ok || res.status === 401)) {
    notifyUnauthorized();
    throw new ApiError('auth', 401, '登录已失效，请重新登录');
  }

  if (!res.ok && !accepted) {
    const message = pickMessage(data, res.status);
    const kind = mapKind(res.status);
    if (kind === 'auth') notifyUnauthorized();
    const headerSeconds = Number(res.headers.get('retry-after'));
    const retryAfter =
      kind === 'throttle' ? headerSeconds || extractSeconds(message) || undefined : undefined;
    throw new ApiError(kind, res.status, message, data, retryAfter);
  }

  return data as T;
}

export const http = {
  get: <T>(url: string, options: Omit<CallOptions, 'method' | 'body'> = {}) =>
    call<T>(url, { ...options, method: 'GET' }),
  post: <T>(url: string, body?: unknown, options: Omit<CallOptions, 'method' | 'body'> = {}) =>
    call<T>(url, { ...options, method: 'POST', body }),
  put: <T>(url: string, body?: unknown, options: Omit<CallOptions, 'method' | 'body'> = {}) =>
    call<T>(url, { ...options, method: 'PUT', body }),
};

/** 兜底：任何 async 代码都必须处理错误（守则 5.3），展示服务端文案。 */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return '请求失败，请稍后重试';
}
