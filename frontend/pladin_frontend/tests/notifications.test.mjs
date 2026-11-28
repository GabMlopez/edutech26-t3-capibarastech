import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ts = require('typescript');
const source = readFileSync(new URL('../src/services/api/notifications.service.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const calls = [];
const module = { exports: {} };
new Function('module', 'exports', 'require', compiled)(module, module.exports, path => {
  assert.equal(path, './client');
  return { api: async url => {
    calls.push(url);
    return { fecha: '2026-12-18', items: [{ tipo: 'feriado', fecha: '2026-12-25', nombre: 'Navidad', dias: 7 }] };
  } };
});

test('las notificaciones consultan la API real de feriados 7/3 días', async () => {
  const items = await module.exports.notificationsService.getAll();
  assert.equal(calls[0], '/api/v1/automatizacion/alertas');
  assert.equal(items[0].title, 'Feriado: Navidad');
  assert.match(items[0].message, /7 días antes/);
});
