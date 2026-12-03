import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseKanekTransfer, readKanekFragment, exportKanekTransfer } from '../src/utils/kanekTransfer.ts';

const fixture = {
  schema: 'kanek.catalog.v1', createdAt: '2026-12-03T00:00:00.000Z',
  minerals: [{ id: 'GEO-cuarzo', name: 'Cuarzo áureo', chemicalFormula: 'SiO2',
    crystalSystem: 'Trigonal', description: 'Referencia científica.' }],
};
test('Recibe el enlace UTF-8 generado por Kanek', () => {
  const fragment = '#kanek=' + Buffer.from(JSON.stringify(fixture)).toString('base64url');
  assert.deepEqual(readKanekFragment(fragment), fixture);
  assert.equal(readKanekFragment('#otra-seccion'), null);
});
test('La exportación usa el mismo contrato y omite precios, stock y credenciales', () => {
  const exported = exportKanekTransfer([{ identifier: 'web-1', name: 'Pirita',
    chemicalFormula: 'FeS2', crystalSystems: 'Cúbico', description: null, price: 999, token: 'secreto' }]);
  assert.equal(exported.minerals[0].name, 'Pirita');
  assert.equal(exported.minerals[0].price, undefined);
  assert.equal(exported.minerals[0].token, undefined);
  assert.equal(exported.minerals[0].description, '');
});
test('Valida la ubicación compartida y elimina campos no permitidos', () => {
  const parsed = parseKanekTransfer(JSON.stringify({ ...fixture, password: 'secreto',
    observation: { latitude: 20.59, longitude: -100.39, accuracyMeters: 5,
      recordedAt: fixture.createdAt, token: 'secreto' } }));
  assert.equal(parsed.password, undefined);
  assert.equal(parsed.observation.token, undefined);
  assert.equal(parsed.observation.latitude, 20.59);
});
test('Rechaza coordenadas imposibles, versiones incorrectas, duplicados y exceso de registros', () => {
  for (const value of [
    { ...fixture, schema: 'invalid' },
    { ...fixture, minerals: Array(101).fill(fixture.minerals[0]) },
    { ...fixture, minerals: [fixture.minerals[0], fixture.minerals[0]] },
    { ...fixture, observation: { latitude: 91, longitude: 0, accuracyMeters: 1, recordedAt: fixture.createdAt } },
    { ...fixture, createdAt: 'sin fecha' },
  ]) assert.throws(() => parseKanekTransfer(JSON.stringify(value)));
});
test('Los datos malformados o grandes fallan sin ejecutarse', () => {
  assert.throws(() => parseKanekTransfer(' '.repeat(2_000_001)));
  assert.throws(() => readKanekFragment('#kanek=' + 'A'.repeat(24001)));
  assert.throws(() => readKanekFragment('#kanek=javascript:alert(1)'));
  const text = '<img src=x onerror=alert(1)>';
  const received = parseKanekTransfer(JSON.stringify({ ...fixture,
    minerals: [{ ...fixture.minerals[0], name: text }] }));
  assert.equal(received.minerals[0].name, text);
});
