import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

// 联调代理见接口文档 1.4：路径与生产保持一致，自签证书需 secure:false。
// 未打 nginx 补丁时，新线浏览器路径会多一层 /api（/api/api/xxx），
// 这里 rewrite 回 FastAPI 的真实路由 /api/xxx。
const TARGET = process.env.VITE_PROXY_TARGET ?? 'https://8.137.207.209:8443';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
  // 部署前缀：线上 nginx 把前端挂在 /app/ 下（见 server-config/nginx/manbing-ip）。
  // 本地 dev / 默认构建仍是 /，生产构建由 .env.production 注入 VITE_BASE=/app/。
  base: env.VITE_BASE || '/',
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: 5173,
    proxy: {
      // 悬浮球助手联调：前端走本地最小助手后端（见 _assistant_dev_server.py），
      // 其余接口仍然落到 TARGET，互不影响。
      '/api/api/assistant': {
        target: 'http://127.0.0.1:8010',
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/api\/api/, '/api'),
      },
      '/api/assistant': {
        target: 'http://127.0.0.1:8010',
        changeOrigin: true,
      },
      '/api/api/ecg': {
        target: TARGET,
        secure: false,
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/api\/api/, '/api'),
      },
      '/api/api/risk': {
        target: TARGET,
        secure: false,
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/api\/api/, '/api'),
      },
      '/api/api/recheck': {
        target: TARGET,
        secure: false,
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/api\/api/, '/api'),
      },
      '/api': { target: TARGET, secure: false, changeOrigin: true },
      '/django': { target: TARGET, secure: false, changeOrigin: true },
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          // 图表库按页面动态 import 前先单独分包，避免首屏过大（守则 4.3）
          charts: ['chart.js'],
        },
      },
    },
  },
  };
});
