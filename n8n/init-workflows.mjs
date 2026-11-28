import { readFileSync, writeFileSync } from 'node:fs';

const flowIds = {
  'replanificar': 'pladinDockerReplan01',
  'chatbot': 'pladinDockerChat01',
  'reporte': 'pladinDockerReport01',
  'vista-previa-documentos': 'pladinDockerImport01',
  'generar-semana': 'pladinDockerWeekly01',
  'alertas': 'pladinDockerAlerts01',
  'feriados': 'pladinDockerHolidays01',
  'notificaciones-whatsapp': 'pladinDockerWhatsApp01',
};

const webhookKey = process.env.PLADIN_N8N_REPLAN_KEY;
const apiKey = process.env.PLADIN_API_KEY;
if (!webhookKey || !apiKey) throw new Error('Faltan PLADIN_N8N_REPLAN_KEY o PLADIN_API_KEY');

const credentials = [
  {
    id: 'pladinDockerWebhookAuth',
    name: 'Pladin Webhook Auth',
    type: 'httpHeaderAuth',
    data: { name: 'X-Pladin-Webhook-Key', value: webhookKey },
  },
  {
    id: 'pladinDockerApiAuth',
    name: 'Pladin API Auth',
    type: 'httpHeaderAuth',
    data: { name: 'X-API-Key', value: apiKey },
  },
];

const files = Object.keys(flowIds);
const workflows = files.map((slug) => {
  const workflow = JSON.parse(readFileSync(`/opt/pladin-flows/${slug}.json`, 'utf8'));
  workflow.id = flowIds[slug];
  workflow.active = false;
  const serialized = JSON.stringify(workflow)
    .replaceAll('http://127.0.0.1:8000', 'http://pladin')
    .replaceAll('http://localhost:8000', 'http://pladin')
    .replaceAll('http://127.0.0.1:11434', 'http://ollama:11434')
    .replaceAll('http://localhost:11434', 'http://ollama:11434');
  const prepared = JSON.parse(serialized);
  for (const node of prepared.nodes ?? []) {
    if (node.type?.endsWith('.webhook') && node.parameters?.authentication === 'headerAuth') {
      node.credentials = { httpHeaderAuth: { id: 'pladinDockerWebhookAuth', name: 'Pladin Webhook Auth' } };
    }
    if (node.type?.endsWith('.httpRequest') && node.parameters?.genericAuthType === 'httpHeaderAuth') {
      node.credentials = { httpHeaderAuth: { id: 'pladinDockerApiAuth', name: 'Pladin API Auth' } };
    }
  }
  return prepared;
});

writeFileSync('/tmp/pladin-credentials.json', JSON.stringify(credentials), { mode: 0o600 });
writeFileSync('/tmp/pladin-workflows.json', JSON.stringify(workflows), { mode: 0o600 });
console.log(`Preparados ${workflows.length} flujos Pladin para importación.`);
