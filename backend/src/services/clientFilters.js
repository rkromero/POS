// Filtros de clientes de fidelización (búsqueda + mensajes de WhatsApp).
// Funciones puras: validan los query params y arman el WHERE parametrizado.

const MAX_DIAS = 3650;
const RECIBIDO = ['no', 'si'];

// Orden único para la tabla y para los destinatarios (misma posición en ambos)
const ORDER_CLIENTES = 'ORDER BY lc.puntos_vigentes DESC, lc.id';

const vacio = (v) => v === undefined || v === null || String(v).trim() === '';

function enteroPositivo(v) {
  const s = String(v).trim();
  if (!/^\d+$/.test(s)) return null;
  const n = Number(s);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

/**
 * Valida search, template_id, recibido y sin_envio_dias.
 * @returns {{ error: string } | { filtros: { search, templateId, recibido, sinEnvioDias } }}
 */
function parseClientFilters(query = {}) {
  const search = typeof query.search === 'string' ? query.search.trim() : '';

  let templateId = null;
  if (!vacio(query.template_id)) {
    templateId = enteroPositivo(query.template_id);
    if (!templateId) return { error: 'template_id inválido' };
  }

  let recibido = null;
  if (templateId) {
    recibido = vacio(query.recibido) ? 'no' : String(query.recibido).trim();
    if (!RECIBIDO.includes(recibido)) return { error: 'recibido debe ser "no" o "si"' };
  }

  let sinEnvioDias = null;
  if (!vacio(query.sin_envio_dias)) {
    sinEnvioDias = enteroPositivo(query.sin_envio_dias);
    if (!sinEnvioDias || sinEnvioDias > MAX_DIAS) return { error: `sin_envio_dias debe ser un entero entre 1 y ${MAX_DIAS}` };
  }

  return { filtros: { search, templateId, recibido, sinEnvioDias } };
}

/**
 * Arma las condiciones SQL (alias lc = loyalty_clients).
 * @param {object} filtros - resultado de parseClientFilters
 * @param {Array} params - parámetros ya cargados (se agregan al final)
 * @returns {{ conds: string[], params: Array }}
 */
function buildClientConditions(filtros, params = []) {
  const p = [...params];
  const conds = [];
  const { search, templateId, recibido, sinEnvioDias } = filtros || {};

  if (search) {
    p.push(`%${search}%`);
    const i = p.length;
    conds.push(`(lc.nombre ILIKE $${i} OR lc.whatsapp ILIKE $${i} OR lc.email ILIKE $${i})`);
  }
  if (templateId) {
    p.push(templateId);
    const sub = `SELECT 1 FROM whatsapp_envios wf WHERE wf.client_id = lc.id AND wf.template_id = $${p.length}`;
    conds.push(recibido === 'si' ? `EXISTS (${sub})` : `NOT EXISTS (${sub})`);
  }
  if (sinEnvioDias) {
    p.push(sinEnvioDias);
    conds.push(`NOT EXISTS (SELECT 1 FROM whatsapp_envios wd WHERE wd.client_id = lc.id AND wd.created_at >= NOW() - make_interval(days => $${p.length}::int))`);
  }
  return { conds, params: p };
}

const toWhere = (conds) => (conds.length ? 'WHERE ' + conds.join(' AND ') : '');

module.exports = { parseClientFilters, buildClientConditions, toWhere, enteroPositivo, ORDER_CLIENTES, MAX_DIAS };
