const { test } = require('node:test');
const assert = require('node:assert/strict');
const { makeRequireWhatsApp } = require('../src/middleware/auth');
const { esBooleanoOpcional } = require('../src/controllers/usersController');

// Pool simulado: devuelve la fila indicada y registra las consultas
function mockDb(row, { fail = false } = {}) {
  const calls = [];
  return {
    calls,
    query: async (sql, params) => {
      calls.push({ sql, params });
      if (fail) throw new Error('db caída');
      return { rows: row ? [row] : [] };
    },
  };
}

// Ejecuta el middleware y devuelve qué pasó
async function correr(mw, user) {
  const out = { next: false, status: null, body: null, err: null };
  const res = {
    status(code) { out.status = code; return this; },
    json(body) { out.body = body; return this; },
  };
  await mw({ user }, res, (err) => { if (err) out.err = err; else out.next = true; });
  return out;
}

test('admin pasa sin consultar la base', async () => {
  const db = mockDb(null);
  const r = await correr(makeRequireWhatsApp(db), { id: 1, role: 'admin' });
  assert.equal(r.next, true);
  assert.equal(db.calls.length, 0);
});

test('cajero con permiso y activo pasa (se lee de la base por id)', async () => {
  const db = mockDb({ puede_whatsapp: true, activo: true });
  const r = await correr(makeRequireWhatsApp(db), { id: 7, role: 'cajero', puede_whatsapp: false });
  assert.equal(r.next, true);
  assert.deepEqual(db.calls[0].params, [7]);
});

test('local con permiso y activo pasa', async () => {
  const r = await correr(makeRequireWhatsApp(mockDb({ puede_whatsapp: true, activo: true })), { id: 3, role: 'local' });
  assert.equal(r.next, true);
});

test('cajero sin permiso recibe 403 aunque el JWT diga que sí', async () => {
  const r = await correr(makeRequireWhatsApp(mockDb({ puede_whatsapp: false, activo: true })), { id: 7, role: 'cajero', puede_whatsapp: true });
  assert.equal(r.next, false);
  assert.equal(r.status, 403);
  assert.ok(r.body.error);
});

test('cajero inactivo recibe 403', async () => {
  const r = await correr(makeRequireWhatsApp(mockDb({ puede_whatsapp: true, activo: false })), { id: 7, role: 'cajero' });
  assert.equal(r.status, 403);
});

test('usuario inexistente o sin id recibe 403', async () => {
  assert.equal((await correr(makeRequireWhatsApp(mockDb(null)), { id: 99, role: 'cajero' })).status, 403);
  const db = mockDb({ puede_whatsapp: true, activo: true });
  assert.equal((await correr(makeRequireWhatsApp(db), { role: 'cajero' })).status, 403);
  assert.equal((await correr(makeRequireWhatsApp(db), undefined)).status, 403);
  assert.equal(db.calls.length, 0);
});

test('error de base se pasa a next(err)', async () => {
  const r = await correr(makeRequireWhatsApp(mockDb(null, { fail: true })), { id: 7, role: 'cajero' });
  assert.equal(r.next, false);
  assert.match(r.err.message, /db caída/);
});

test('esBooleanoOpcional', () => {
  for (const v of [undefined, null, true, false]) assert.equal(esBooleanoOpcional(v), true);
  for (const v of ['true', 1, 0, 'si', {}]) assert.equal(esBooleanoOpcional(v), false);
});
