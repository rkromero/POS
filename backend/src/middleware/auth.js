const jwt = require('jsonwebtoken');

function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Token de acceso requerido' });

  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({ error: 'Token inválido o expirado' });
  }
}

function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ error: 'Acceso restringido a administradores' });
  }
  next();
}

// Permite el acceso solo a los roles indicados: requireRole('admin', 'local')
function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user?.role)) {
      return res.status(403).json({ error: 'No tenés permisos para esta acción' });
    }
    next();
  };
}

// Permiso por usuario para enviar mensajes de WhatsApp. Los admin siempre pueden;
// el resto necesita puede_whatsapp y estar activo. Se lee de la base en cada
// request (no del JWT) para que un cambio del admin aplique al instante.
function makeRequireWhatsApp(db) {
  return async function requireWhatsApp(req, res, next) {
    if (req.user?.role === 'admin') return next();
    const id = Number(req.user?.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(403).json({ error: 'No tenés permiso para enviar mensajes de WhatsApp' });
    }
    try {
      const r = await db.query('SELECT puede_whatsapp, activo FROM users WHERE id = $1', [id]);
      const u = r.rows[0];
      if (u && u.puede_whatsapp === true && u.activo === true) return next();
      return res.status(403).json({ error: 'No tenés permiso para enviar mensajes de WhatsApp' });
    } catch (err) {
      return next(err);
    }
  };
}

// pool se carga recién al usar el middleware real (los tests inyectan un mock)
let requireWhatsAppReal = null;
function requireWhatsApp(req, res, next) {
  if (!requireWhatsAppReal) requireWhatsAppReal = makeRequireWhatsApp(require('../db/pool'));
  return requireWhatsAppReal(req, res, next);
}

module.exports = { authenticateToken, requireAdmin, requireRole, requireWhatsApp, makeRequireWhatsApp };
