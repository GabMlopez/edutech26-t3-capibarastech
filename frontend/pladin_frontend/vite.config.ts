import path from 'path';
import { defineConfig, loadEnv, type Plugin, type ProxyOptions } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ mode }) => {
  const env = {
    ...loadEnv(mode, path.resolve(__dirname, '../..'), 'PLADIN_'),
    ...loadEnv(mode, process.cwd(), 'PLADIN_'),
    ...Object.fromEntries(Object.entries(process.env).filter(([key]) => key.startsWith('PLADIN_'))),
  } as Record<string, string>;
  const destination = env.PLADIN_API_URL || 'http://127.0.0.1:8000';
  // Session and service-key checks always pass through FastAPI, including integrations.
  const backend = (rewrite?: (path: string) => string): ProxyOptions => ({
    target: destination,
    rewrite,
    configure(server) {
      server.on('proxyReq', request => {
        request.setHeader('X-Pladin-Browser', '1');
        request.removeHeader('X-API-Key');
        request.removeHeader('X-Pladin-Webhook-Key');
        if (env.PLADIN_API_KEY) request.setHeader('X-API-Key', env.PLADIN_API_KEY);
      });
      server.on('error', (_error, _request, response) => {
        if (response && 'writeHead' in response && !response.headersSent)
          response
            .writeHead(502, { 'Content-Type': 'application/json' })
            .end(
              JSON.stringify({
                detail:
                  'No se pudo conectar con FastAPI. Inicia el backend y verifica PLADIN_API_URL y PLADIN_API_KEY en el servidor.',
              })
            );
      });
    },
  });
  const proxy: Record<string, ProxyOptions> = {
    '/api/v1': backend(),
    '/integraciones/n8n/importar': backend(() => '/api/v1/documentos/vista-previa'),
    '/integraciones/n8n/chat': backend(() => '/api/v1/automatizacion/chatbot'),
    '/integraciones/n8n/reporte': backend(() => '/api/v1/automatizacion/reporte'),
    '/integraciones/n8n/planificar': backend(() => '/api/v1/academico/planificar'),
  };
  function guard(
    req: import('node:http').IncomingMessage,
    res: import('node:http').ServerResponse,
    next: () => void
  ) {
    if (!req.url?.startsWith('/api/v1') && !req.url?.startsWith('/integraciones/n8n/'))
      return next();
    const host = req.headers.host ?? '',
      origin = req.headers.origin;
    if (
      !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) ||
      req.headers['sec-fetch-site'] === 'cross-site' ||
      (origin && origin !== `http://${host}`)
    ) {
      res.writeHead(403).end();
      return;
    }
    next();
  }
  const localOnly: Plugin = {
    name: 'pladin-local-api',
    configureServer(server) {
      server.middlewares.use(guard);
    },
    configurePreviewServer(server) {
      server.middlewares.use(guard);
    },
  };
  return {
    server: { host: '127.0.0.1', proxy },
    preview: { host: '127.0.0.1', proxy },
    plugins: [localOnly, react(), tailwindcss()],
    resolve: { alias: { '@': path.resolve(__dirname, './src') } },
  };
});
