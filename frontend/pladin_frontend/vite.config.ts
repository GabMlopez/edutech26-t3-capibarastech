import path from 'path';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'PLADIN_');
  const destination = env.PLADIN_API_URL || 'http://127.0.0.1:8000';
  const proxy = {
    '/api/v1': {
      target: destination,
      configure(server) {
        server.on('proxyReq', request => {
          request.removeHeader('X-API-Key');
          if (env.PLADIN_API_KEY) request.setHeader('X-API-Key', env.PLADIN_API_KEY);
        });
      },
    },
  } satisfies Record<string, import('vite').ProxyOptions>;
  const localOnly: Plugin = {
    name: 'pladin-local-api',
    configureServer(server) { server.middlewares.use(guard); },
    configurePreviewServer(server) { server.middlewares.use(guard); },
  };
  function guard(req: import('node:http').IncomingMessage, res: import('node:http').ServerResponse, next: () => void) {
    if (!req.url?.startsWith('/api/v1')) return next();
    const host = req.headers.host ?? '';
    const expected = `http://${host}`;
    const origin = req.headers.origin;
    if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) || req.headers['sec-fetch-site'] === 'cross-site' || (origin && origin !== expected)) {
      res.writeHead(403).end();
      return;
    }
    next();
  }
  return {
  server: { host: '127.0.0.1', proxy },
  preview: { host: '127.0.0.1', proxy },
  plugins: [localOnly, react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  };
});
