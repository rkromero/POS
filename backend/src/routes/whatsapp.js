const express = require('express');
const router = express.Router();
const { authenticateToken, requireAdmin } = require('../middleware/auth');
const ctrl = require('../controllers/whatsappController');

// Mensajes de WhatsApp a clientes de fidelización: sólo admin
router.use(authenticateToken, requireAdmin);

// Plantillas
router.get('/templates', ctrl.getTemplates);
router.post('/templates', ctrl.createTemplate);
router.put('/templates/:id', ctrl.updateTemplate);
router.delete('/templates/:id', ctrl.deleteTemplate);

// Clientes con WhatsApp cargado (para envío masivo)
router.get('/destinatarios', ctrl.getDestinatarios);

// Historial de envíos
router.get('/envios', ctrl.getEnvios);
router.post('/envios', ctrl.createEnvio);
// ¿Quiénes de estos clientes ya recibieron la plantilla?
router.post('/envios/recibidos', ctrl.getRecibidos);

module.exports = router;
