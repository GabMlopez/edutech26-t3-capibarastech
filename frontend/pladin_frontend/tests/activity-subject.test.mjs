import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ts = require('typescript');
const source = readFileSync(new URL('../src/services/api/activities.service.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const calls = [];
const rows = [{ id: 1, semana_id: 7, titulo: 'Clase', descripcion: '', tipo: 'clase', fecha: '2026-03-03', hora_inicio: null, hora_fin: null, aula: '', estado: 'planificada', asignatura: 'Física' },
  { id: 2, semana_id: 7, titulo: 'Legado', descripcion: '', tipo: 'clase', fecha: '2026-03-03', hora_inicio: null, hora_fin: null, aula: '', estado: 'planificada' }];
const module = { exports: {} };
new Function('module', 'exports', 'require', compiled)(module, module.exports, path => {
  if (path === './planning.service') return { planningService: { getPartials: async () => [{ id: '3' }], getWeeks: async () => [{ id: 7, parcial_id: 3, numero: 1, fecha_inicio: '2026-03-02', fecha_fin: '2026-03-08' }] }, localDate: () => '2026-03-02' };
  if (path === './client') return { api: async (url, opts) => { calls.push({ url, opts }); if (url.includes('importar')) return { creadas: 1, ids: [4] }; if (opts?.method === 'PUT') return { ...rows[0], ...JSON.parse(opts.body) }; if (opts?.method === 'POST') return { ...rows[0], ...JSON.parse(opts.body) }; if (url.includes('limit=')) return { items: rows, total: rows.length }; return rows[0]; } };
  throw Error(path);
});

test('list uses persisted subject and labels legacy blank without inventing assignment', async () => {
  const activities = await module.exports.activitiesService.getAll();
  assert.equal(activities[0].subjectName, 'Física');
  assert.equal(activities[1].subjectName, 'Sin asignatura');
});

test('save and confirmed import send selected subject name', async () => {
  await module.exports.activitiesService.update('1', { subjectName: 'Matemáticas' });
  assert.equal(JSON.parse(calls.at(-1).opts.body).asignatura, 'Matemáticas');
  await module.exports.importGeneratedActivities([{ titulo: 'Clase', descripcion: '', tipo: 'clase', fecha: '2026-03-03', hora_inicio: '07:00', hora_fin: '08:00' }], 3, 'Física');
  const imported = JSON.parse(calls.at(-1).opts.body);
  assert.equal(imported.confirmar, true);
  assert.equal(imported.actividades[0].asignatura, 'Física');
});

test('manual and weekly UI use scoped professor assignments instead of a global catalog', () => {
  const modal = readFileSync(new URL('../src/components/activities/ActivityFormModal.tsx', import.meta.url), 'utf8');
  const assistant = readFileSync(new URL('../src/pages/profesor/AIAssistantPage.tsx', import.meta.url), 'utf8');
  for (const source of [modal, assistant]) {
    assert.match(source, /scopedData\(\)/);
    assert.match(source, /Asignatura/);
    assert.match(source, /assignments/);
  }
  assert.match(assistant, /importGeneratedActivities\(selected, Number\(planningPartialId\),/);
});
