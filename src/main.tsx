import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@/styles/tailwind.css';
import App from './App';

// 开发期用 MSW 兜底，无后端也能跑通全流程（.env.development 开启）。
async function enableMocking(): Promise<void> {
  if (import.meta.env.VITE_USE_MOCK !== 'true') return;
  const { worker } = await import('./mocks/browser');
  await worker.start({
    onUnhandledRequest: 'bypass',
    serviceWorker: { url: '/mockServiceWorker.js' },
  });
}

enableMocking()
  .catch((error: unknown) => {
    console.error('[mock] 启动失败，将直接请求真实后端', error);
  })
  .finally(() => {
    const container = document.getElementById('root');
    if (!container) return;
    createRoot(container).render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
  });
