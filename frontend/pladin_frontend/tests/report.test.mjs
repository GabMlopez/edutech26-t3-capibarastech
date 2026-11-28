import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ts = require('typescript');
const source = readFileSync(new URL('../src/services/api/report.service.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const calls = [];
const module = { exports: {} };
new Function('module', 'exports', 'require', compiled)(module, module.exports, path => {
  assert.equal(path, './client');
  return { api: async (url, opts) => { calls.push({ url, opts }); return { parcial_id: 6, temas: [], total_ajustes_inclusion: 0 }; } };
});

test('reporte de seguimiento consulta el parcial y su inclusión real', async () => {
  const report = await module.exports.reportService.generar(6);
  assert.equal(calls[0].url, '/api/v1/parciales/6/reporte');
  assert.equal(calls[0].opts.method, 'GET');
  assert.equal(report.parcial_id, 6);
  assert.deepEqual(report.temas, []);
});
