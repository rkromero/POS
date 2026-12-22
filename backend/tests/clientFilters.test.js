const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  parseClientFilters, buildClientConditions, toWhere, enteroPositivo,
} = require('../src/services/clientFilters');
const { validarRecibidos, validarIdsEliminar } = require('../src/controllers/whatsappController');

test('validarIdsEliminar', () => {
  assert.deepEqual(validarIdsEliminar({ ids: [3, '4', 3] }), { ids: [3, 4] });
  assert.ok(validarIdsEliminar({ ids: [] }).error);
  assert.ok(validarIdsEliminar({}).error);
  assert.ok(validarIdsEliminar(null).error);
  assert.ok(validarIdsEliminar({ ids: 'x' }).error);
  assert.ok(validarIdsEliminar({ ids: [1, 0] }).error);
  assert.ok(validarIdsEliminar({ ids: [1, 'abc'] }).error);
  assert.ok(validarIdsEliminar({ ids: [1.5] }).error);
  assert.equal(validarIdsEliminar({ ids: new Array(500).fill(1) }).ids.length, 1);
  assert.ok(validarIdsEliminar({ ids: new Array(501).fill(1) }).error);
});

test('parseClientFilters: sin filtros', () => {
  assert.deepEqual(parseClientFilters({}).filtros, { search: '', templateId: null, recibido: null, sinEnvioDias: null });
  assert.deepEqual(
    parseClientFilters({ search: '  ana ', template_id: '', sin_envio_dias: ' ', recibido: 'si' }).filtros,
    { search: 'ana', templateId: null, recibido: null, sinEnvioDias: null }
  );
});

test('parseClientFilters: plantilla con recibido por defecto "no"', () => {
  assert.deepEqual(parseClientFilters({ template_id: '7' }).filtros,
    { search: '', templateId: 7, recibido: 'no', sinEnvioDias: null });
  assert.equal(parseClientFilters({ template_id: '7', recibido: 'si' }).filtros.recibido, 'si');
  assert.equal(parseClientFilters({ sin_envio_dias: '30' }).filtros.sinEnvioDias, 30);
});

test('parseClientFilters: valores inválidos', () => {
  for (const q of [
    { template_id: 'abc' }, { template_id: '0' }, { template_id: '-3' }, { template_id: '1.5' },
    { template_id: '2', recibido: 'tal vez' },
    { sin_envio_dias: '0' }, { sin_envio_dias: 'x' }, { sin_envio_dias: '-1' }, { sin_envio_dias: '99999' },
  ]) {
    assert.ok(parseClientFilters(q).error, JSON.stringify(q));
  }
});

test('buildClientConditions: combina búsqueda y filtros con parámetros numerados', () => {
  const { filtros } = parseClientFilters({ search: 'ana', template_id: '4', sin_envio_dias: '15' });
  const { conds, params } = buildClientConditions(filtros);
  assert.deepEqual(params, ['%ana%', 4, 15]);
  assert.equal(conds.length, 3);
  assert.match(conds[0], /ILIKE \$1/);
  assert.match(conds[1], /^NOT EXISTS .*template_id = \$2/);
  assert.match(conds[2], /make_interval\(days => \$3::int\)/);
  assert.match(toWhere(conds), /^WHERE .* AND .* AND /);
});

test('buildClientConditions: recibido "si" usa EXISTS y respeta params previos', () => {
  const { filtros } = parseClientFilters({ template_id: '9', recibido: 'si' });
  const { conds, params } = buildClientConditions(filtros, ['previo']);
  assert.deepEqual(params, ['previo', 9]);
  assert.match(conds[0], /^EXISTS .*template_id = \$2/);
  assert.equal(toWhere([]), '');
});

test('enteroPositivo', () => {
  assert.equal(enteroPositivo('12'), 12);
  assert.equal(enteroPositivo(5), 5);
  for (const v of ['0', '', 'a', '1e3', '2.0', '-1']) assert.equal(enteroPositivo(v), null, v);
});

test('validarRecibidos', () => {
  assert.deepEqual(validarRecibidos({ template_id: 3, client_ids: [1, '2', 2] }), { clientIds: [1, 2], templateId: 3 });
  assert.deepEqual(validarRecibidos({ template_id: '3', client_ids: [] }), { clientIds: [], templateId: 3 });
  assert.ok(validarRecibidos({ client_ids: [1] }).error);
  assert.ok(validarRecibidos({ template_id: 3, client_ids: 'x' }).error);
  assert.ok(validarRecibidos({ template_id: 3, client_ids: [1, 'abc'] }).error);
  assert.ok(validarRecibidos({ template_id: 3, client_ids: new Array(10001).fill(1) }).error);
});
