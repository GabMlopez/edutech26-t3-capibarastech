import path from 'path';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'PLADIN_');
  const destination = env.PLADIN_API_URL || 'http://127.0.0.1:8000';
  const hook = env.PLADIN_N8N_IMPORT_URL ? new URL(env.PLADIN_N8N_IMPORT_URL) : null;
  if (hook && (!env.PLADIN_N8N_IMPORT_KEY || !['http:', 'https:'].includes(hook.protocol) || hook.username || hook.password || hook.search || hook.hash || !hook.pathname.endsWith('/pladin-vista-previa'))) throw Error('Webhook de importación inválido');
  const proxy: Record<string, import('vite').ProxyOptions> = {
    '/integraciones/n8n/importar': {
      target: hook?.origin || destination,
      changeOrigin: !!hook,
      rewrite: () => hook?.pathname || '/api/v1/documentos/vista-previa',
      configure(server) { server.on('proxyReq', request => {
        request.removeHeader('X-API-Key'); request.removeHeader('X-Pladin-Webhook-Key');
        if (hook) request.setHeader('X-Pladin-Webhook-Key', env.PLADIN_N8N_IMPORT_KEY);
        else if (env.PLADIN_API_KEY) request.setHeader('X-API-Key',env.PLADIN_API_KEY);
      }); },
    },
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
  const integrations = [
    ['/integraciones/n8n/chat',env.PLADIN_N8N_CHAT_URL,'/pladin-chatbot'],
    ['/integraciones/n8n/reporte',env.PLADIN_N8N_REPORT_URL,'/pladin-reporte'],
    ['/integraciones/n8n/planificar',env.PLADIN_N8N_GENERAR_URL,'/pladin-generar-semana'],
  ];
  for (const [route, url, expectedPath] of integrations) {
    if (!url) continue;
    const target=new URL(url);
    if (!env.PLADIN_N8N_WORKFLOW_KEY || target.username || target.password || target.search || target.hash || !target.pathname.endsWith(expectedPath)
      || !(target.protocol==='https:' || (target.protocol==='http:' && ['localhost','127.0.0.1'].includes(target.hostname)))) throw Error('Webhook n8n inválido');
    proxy[route]={target:target.origin,changeOrigin:true,rewrite:()=>target.pathname,configure(server){
      server.on('proxyReq',req=>{req.removeHeader('X-API-Key');req.removeHeader('X-Pladin-Webhook-Key');req.setHeader('X-Pladin-Webhook-Key',env.PLADIN_N8N_WORKFLOW_KEY);});
    }};
  }
  const localOnly: Plugin = {
    name: 'pladin-local-api',
    configureServer(server) { server.middlewares.use(guard); },
    configurePreviewServer(server) { server.middlewares.use(guard); },
  };
  function guard(req: import('node:http').IncomingMessage, res: import('node:http').ServerResponse, next: () => void) {
    if (!req.url?.startsWith('/api/v1') && !req.url?.startsWith('/integraciones/n8n/')) return next();
    if (req.url.split('?')[0] === '/integraciones/n8n/planificar' && !env.PLADIN_N8N_GENERAR_URL) {
      res.writeHead(503, {'Content-Type':'application/json'}).end(JSON.stringify({detail:'Configura PLADIN_N8N_GENERAR_URL para generar actividades.'}));
      return;
    }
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
