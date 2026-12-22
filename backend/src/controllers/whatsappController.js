const pool = require('../db/pool');
const {
  parseClientFilters, buildClientConditions, toWhere, enteroPositivo, ORDER_CLIENTES,
} = require('../services/clientFilters');

const MAX_DESTINATARIOS = 10000;
const MAX_NOMBRE = 100;
const MAX_MENSAJE = 4000;
const MODOS = ['individual', 'masivo'];

function badRequest(res, msg) {
  return res.status(400).json({ error: msg });
}

function parseId(v) {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : null;
}

// Valida nombre/mensaje de una plantilla. Devuelve { error } o { nombre, mensaje }
function validarPlantilla(body = {}) {
  const nombre = typeof body.nombre === 'string' ? body.nombre.trim() : '';
  const mensaje = typeof body.mensaje === 'string' ? body.mensaje.trim() : '';
  if (!nombre) return { error: 'El nombre es obligatorio' };
  if (MAX_NOMBRE < nombre.length) return { error: `El nombre no puede superar ${MAX_NOMBRE} caracteres` };
  if (!mensaje) return { error: 'El mensaje es obligatorio' };
  if (MAX_MENSAJE < mensaje.length) return { error: `El mensaje no puede superar ${MAX_MENSAJE} caracteres` };
  return { nombre, mensaje };
}

// ── Plantillas ─────────────────────────────────────────────────
async function getTemplates(req, res, next) {
  try {
    const r = await pool.query('SELECT * FROM whatsapp_templates WHERE activo = TRUE ORDER BY nombre');
    res.json(r.rows);
  } catch (err) { next(err); }
}

async function createTemplate(req, res, next) {
  try {
    const v = validarPlantilla(req.body);
    if (v.error) return badRequest(res, v.error);
    const r = await pool.query(
      'INSERT INTO whatsapp_templates (nombre, mensaje) VALUES ($1, $2) RETURNING *',
      [v.nombre, v.mensaje]
    );
    res.status(201).json(r.rows[0]);
  } catch (err) { next(err); }
}

async function updateTemplate(req, res, next) {
  try {
    const id = parseId(req.params.id);
    if (!id) return badRequest(res, 'ID inválido');
    const v = validarPlantilla(req.body);
    if (v.error) return badRequest(res, v.error);
    const r = await pool.query(
      `UPDATE whatsapp_templates SET nombre = $1, mensaje = $2, updated_at = NOW()
       WHERE id = $3 AND activo = TRUE RETURNING *`,
      [v.nombre, v.mensaje, id]
    );
    if (!r.rows[0]) return res.status(404).json({ error: 'Plantilla no encontrada' });
    res.json(r.rows[0]);
  } catch (err) { next(err); }
}

// Baja lógica: el historial de envíos conserva la referencia a la plantilla
async function deleteTemplate(req, res, next) {
  try {
    const id = parseId(req.params.id);
    if (!id) return badRequest(res, 'ID inválido');
    const r = await pool.query(
      'UPDATE whatsapp_templates SET activo = FALSE, updated_at = NOW() WHERE id = $1 AND activo = TRUE RETURNING id',
      [id]
    );
    if (!r.rows[0]) return res.status(404).json({ error: 'Plantilla no encontrada' });
    res.json({ ok: true });
  } catch (err) { next(err); }
}

// ── Destinatarios ──────────────────────────────────────────────
// Acepta los mismos filtros que GET /loyalty/clientes (search, template_id,
// recibido, sin_envio_dias) y un limit opcional. Mismo orden que la tabla.
async function getDestinatarios(req, res, next) {
  try {
    const parsed = parseClientFilters(req.query);
    if (parsed.error) return badRequest(res, parsed.error);
    let limit = null;
    if (req.query.limit !== undefined && String(req.query.limit).trim() !== '') {
      limit = enteroPositivo(req.query.limit);
      if (!limit || MAX_DESTINATARIOS < limit) return badRequest(res, `limit debe ser un entero entre 1 y ${MAX_DESTINATARIOS}`);
    }
    const { conds, params } = buildClientConditions(parsed.filtros);
    conds.unshift(`lc.whatsapp IS NOT NULL AND TRIM(lc.whatsapp) <> ''`);
    if (limit) params.push(limit);
    const r = await pool.query(
      `SELECT lc.id, lc.nombre, lc.whatsapp, lc.puntos_vigentes, lc.nivel, we.ultimo_envio
       FROM loyalty_clients lc
       LEFT JOIN LATERAL (
         SELECT MAX(created_at) AS ultimo_envio FROM whatsapp_envios WHERE client_id = lc.id
       ) we ON TRUE
       ${toWhere(conds)}
       ${ORDER_CLIENTES}
       ${limit ? `LIMIT $${params.length}` : ''}`,
      params
    );
    res.json(r.rows);
  } catch (err) { next(err); }
}

// Valida { client_ids, template_id }. Devuelve { error } o { clientIds, templateId }
function validarRecibidos(body = {}) {
  const templateId = parseId(body.template_id);
  if (!templateId) return { error: 'Plantilla inválida' };
  if (!Array.isArray(body.client_ids)) return { error: 'client_ids debe ser una lista' };
  if (MAX_DESTINATARIOS < body.client_ids.length) return { error: `Máximo ${MAX_DESTINATARIOS} clientes por consulta` };
  const ids = [];
  for (const v of body.client_ids) {
    const id = parseId(v);
    if (!id) return { error: 'client_ids contiene un ID inválido' };
    ids.push(id);
  }
  return { clientIds: [...new Set(ids)], templateId };
}

// Qué clientes de la lista ya recibieron esa plantilla
async function getRecibidos(req, res, next) {
  try {
    const v = validarRecibidos(req.body);
    if (v.error) return badRequest(res, v.error);
    if (v.clientIds.length === 0) return res.json({ ids: [] });
    const r = await pool.query(
      `SELECT DISTINCT client_id FROM whatsapp_envios
       WHERE template_id = $1 AND client_id = ANY($2::int[])`,
      [v.templateId, v.clientIds]
    );
    res.json({ ids: r.rows.map(function (fila) { return fila.client_id; }) });
  } catch (err) { next(err); }
}

// ── Envíos (historial) ─────────────────────────────────────────
async function createEnvio(req, res, next) {
  try {
    const { client_id, template_id, telefono, mensaje, modo = 'individual' } = req.body || {};
    const clientId = parseId(client_id);
    if (!clientId) return badRequest(res, 'Cliente inválido');
    const templateId = template_id === undefined || template_id === null || template_id === ''
      ? null : parseId(template_id);
    if (template_id && !templateId) return badRequest(res, 'Plantilla inválida');
    const tel = typeof telefono === 'string' ? telefono.trim() : '';
    if (!tel || tel.length > 30) return badRequest(res, 'Teléfono inválido');
    const texto = typeof mensaje === 'string' ? mensaje.trim() : '';
    if (!texto) return badRequest(res, 'El mensaje es obligatorio');
    if (MAX_MENSAJE < texto.length) return badRequest(res, `El mensaje no puede superar ${MAX_MENSAJE} caracteres`);
    if (!MODOS.includes(modo)) return badRequest(res, 'Modo inválido');

    const cli = await pool.query('SELECT id FROM loyalty_clients WHERE id = $1', [clientId]);
    if (!cli.rows[0]) return res.status(404).json({ error: 'Cliente no encontrado' });

    const r = await pool.query(
      `INSERT INTO whatsapp_envios (client_id, template_id, telefono, mensaje, modo, enviado_por)
       VALUES ($1, (SELECT id FROM whatsapp_templates WHERE id = $2), $3, $4, $5, $6)
       RETURNING *`,
      [clientId, templateId, tel, texto, modo, req.user?.id || null]
    );
    res.status(201).json(r.rows[0]);
  } catch (err) { next(err); }
}

async function getEnvios(req, res, next) {
  try {
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 50, 1), 100);
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const offset = (page - 1) * limit;
    const r = await pool.query(
      `SELECT we.id, we.client_id, we.template_id, we.telefono, we.mensaje, we.modo, we.created_at,
              lc.nombre AS cliente_nombre, wt.nombre AS template_nombre, u.nombre AS enviado_por_nombre
       FROM whatsapp_envios we
       LEFT JOIN loyalty_clients lc ON lc.id = we.client_id
       LEFT JOIN whatsapp_templates wt ON wt.id = we.template_id
       LEFT JOIN users u ON u.id = we.enviado_por
       ORDER BY we.created_at DESC, we.id DESC
       LIMIT $1 OFFSET $2`,
      [limit, offset]
    );
    const total = await pool.query('SELECT COUNT(*) FROM whatsapp_envios');
    res.json({ data: r.rows, total: parseInt(total.rows[0].count, 10), page, limit });
  } catch (err) { next(err); }
}

// ── Quitar envíos registrados por error (admin) ────────────────
const MAX_ELIMINAR = 500;

// Valida { ids }: lista de 1 a 500 enteros positivos. Devuelve { error } o { ids }
function validarIdsEliminar(body = {}) {
  const lista = body && body.ids;
  if (!Array.isArray(lista) || lista.length === 0) return { error: 'ids debe ser una lista con al menos un ID' };
  if (MAX_ELIMINAR < lista.length) return { error: `Máximo ${MAX_ELIMINAR} envíos por vez` };
  const ids = [];
  for (const v of lista) {
    const id = parseId(v);
    if (!id) return { error: 'ids contiene un ID inválido' };
    ids.push(id);
  }
  return { ids: [...new Set(ids)] };
}

async function deleteEnvio(req, res, next) {
  try {
    const id = parseId(req.params.id);
    if (!id) return badRequest(res, 'ID inválido');
    const r = await pool.query('DELETE FROM whatsapp_envios WHERE id = $1 RETURNING id', [id]);
    if (!r.rows[0]) return res.status(404).json({ error: 'Envío no encontrado' });
    res.json({ ok: true, eliminados: 1 });
  } catch (err) { next(err); }
}

async function deleteEnvios(req, res, next) {
  try {
    const v = validarIdsEliminar(req.body);
    if (v.error) return badRequest(res, v.error);
    const r = await pool.query('DELETE FROM whatsapp_envios WHERE id = ANY($1::int[])', [v.ids]);
    res.json({ ok: true, eliminados: r.rowCount });
  } catch (err) { next(err); }
}

module.exports = {
  deleteEnvio, deleteEnvios, validarIdsEliminar,
  getTemplates, createTemplate, updateTemplate, deleteTemplate,
  getDestinatarios, createEnvio, getEnvios, getRecibidos,
  validarPlantilla, validarRecibidos,
};
