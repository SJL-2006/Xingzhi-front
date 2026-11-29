import { afterEach, describe, expect, it, vi } from 'vitest';
import { http, HttpResponse } from 'msw';
import { server } from '@/test/server';
import {
  ApiError,
  call,
  ensureCsrf,
  resetUnauthorizedGuard,
  setUnauthorizedHandler,
} from './client';

afterEach(() => {
  setUnauthorizedHandler(null);
  resetUnauthorizedGuard();
});

describe('api/client 错误归一', () => {
  it('401 JSON → auth 错误，且只触发一次全局跳转', async () => {
    const handler = vi.fn();
    setUnauthorizedHandler(handler);

    await expect(call('/api/auth/me')).rejects.toMatchObject({ kind: 'auth', status: 401 });
    await expect(call('/api/auth/me')).rejects.toBeInstanceOf(ApiError);

    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('Django 未登录返回 HTML（200）→ 按 auth 处理，不能当成功数据', async () => {
    server.use(
      http.get('/api/auth/me', () =>
        new HttpResponse('<!doctype html><html>login</html>', {
          headers: { 'Content-Type': 'text/html; charset=utf-8' },
        }),
      ),
    );

    await expect(call('/api/auth/me')).rejects.toMatchObject({ kind: 'auth', status: 401 });
  });

  it('429 读取 Retry-After 秒数', async () => {
    server.use(
      http.post('/api/input_glucose', () =>
        HttpResponse.json(
          { status: 'error', message: '输入过快，请 42 秒后再输入' },
          { status: 429, headers: { 'Retry-After': '42' } },
        ),
      ),
    );

    try {
      await call('/api/input_glucose', { method: 'POST', body: { glucose: 6.4 } });
      expect.unreachable('应当抛出 429');
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      const apiError = error as ApiError;
      expect(apiError.kind).toBe('throttle');
      expect(apiError.retryAfter).toBe(42);
      expect(apiError.message).toContain('输入过快');
    }
  });

  it('429 无 Retry-After 头时从中文文案解析秒数', async () => {
    server.use(
      http.post('/api/input_glucose', () =>
        HttpResponse.json(
          { status: 'error', message: '输入过快，请 297 秒后再输入' },
          { status: 429 },
        ),
      ),
    );

    try {
      await call('/api/input_glucose', { method: 'POST', body: { glucose: 6.4 } });
      expect.unreachable('应当抛出 429');
    } catch (error) {
      expect((error as ApiError).retryAfter).toBe(297);
    }
  });

  it('5xx → server 错误，使用服务端文案', async () => {
    server.use(
      http.get('/api/glucose_history', () =>
        HttpResponse.json({ detail: '服务暂时不可用' }, { status: 503 }),
      ),
    );

    try {
      await call('/api/glucose_history');
      expect.unreachable('应当抛出 5xx');
    } catch (error) {
      const apiError = error as ApiError;
      expect(apiError.kind).toBe('server');
      expect(apiError.message).toBe('服务暂时不可用');
    }
  });

  it('网络异常 → network 错误', async () => {
    server.use(http.get('/api/glucose_history', () => HttpResponse.error()));

    try {
      await call('/api/glucose_history');
      expect.unreachable('应当抛出网络错误');
    } catch (error) {
      expect((error as ApiError).kind).toBe('network');
      expect((error as ApiError).status).toBe(0);
    }
  });

  it('所有请求自动注入 X-Requested-With', async () => {
    let captured: Request | null = null;
    server.use(
      http.get('/api/glucose_history', ({ request }) => {
        captured = request;
        return HttpResponse.json({
          status: 'success',
          glucose: [],
          time: [],
          count: 0,
          last_input_at: null,
        });
      }),
    );

    await call('/api/glucose_history');
    expect(captured).not.toBeNull();
    expect((captured as Request | null)?.headers.get('X-Requested-With')).toBe('XMLHttpRequest');
  });

  it('Django 写请求注入 X-CSRFToken', async () => {
    document.cookie = 'csrftoken=test-token; path=/';
    let csrfHeader: string | null = null;
    server.use(
      http.post('/django/api/alerts/read/', ({ request }) => {
        csrfHeader = request.headers.get('X-CSRFToken');
        return HttpResponse.json({ status: 'success', updated: 1, unread: 0 });
      }),
    );

    await call('/django/api/alerts/read/', { method: 'POST', body: { alert_id: 5 } });
    expect(csrfHeader).toBe('test-token');
  });

  it('ensureCsrf 在无 cookie 时请求 Django 登录页', async () => {
    let primed = false;
    server.use(
      http.get('/django/login/', () => {
        primed = true;
        return new HttpResponse('<html></html>', {
          headers: { 'Content-Type': 'text/html', 'Set-Cookie': 'csrftoken=from-login; Path=/' },
        });
      }),
    );

    await ensureCsrf();
    expect(primed).toBe(true);
  });
});
