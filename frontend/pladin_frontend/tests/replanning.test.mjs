import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ts = require('typescript');
const source = readFileSync(new URL('../src/services/api/replanning.service.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const calls = [];
const module = { exports: {} };
new Function('module', 'exports', 'require', compiled)(module, module.exports, path => {
  assert.equal(path, './client');
  return { api: async (url, opts) => { calls.push({ url, opts }); return { aplicado: true, actualizadas: 1 }; } };
});

test('un evento fuera del calendario lleva justificación y confirmación al aplicar', async () => {
  const proposal = {
    fecha_original: '2026-12-02',
    propuestas: [{ id: 42, semana_id: 7, fecha_propuesta: '2026-12-03' }],
    aplicado: false,
  };
  await module.exports.replanningService.apply(3, proposal, 'Suspensión imprevista');
  assert.equal(calls.length, 1);
  const body = JSON.parse(calls[0].opts.body);
  assert.equal(body.confirmar, true);
  assert.equal(body.justificacion, 'Suspensión imprevista');
  assert.deepEqual(body.cambios, [{ actividad_id: 42, semana_id: 7, fecha: '2026-12-03' }]);
});
