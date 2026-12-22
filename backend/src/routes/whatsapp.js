const express = require('express');
const router = express.Router();
const { authenticateToken, requireAdmin, requireWhatsApp } = require('../middleware/auth');
const ctrl = require('../controllers/whatsappController');
const loyaltyCtrl = require('../controllers/loyaltyController');

// Mensajes de WhatsApp a clientes de fidelización.
// Admin: todo. Usuarios con permiso puede_whatsapp: elegir plantillas y enviar.
router.use(authenticateToken);

// Plantillas: todos los habilitados las leen; sólo el admin las edita
router.get('/templates', requireWhatsApp, ctrl.getTemplates);
router.post('/templates', requireAdmin, ctrl.createTemplate);
router.put('/templates/:id', requireAdmin, ctrl.updateTemplate);
router.delete('/templates/:id', requireAdmin, ctrl.deleteTemplate);

// Listado de clientes con filtros (misma lógica que GET /loyalty/clientes)
router.get('/clientes', requireWhatsApp, loyaltyCtrl.getClientes);

// Clientes con WhatsApp cargado (para envío masivo)
router.get('/destinatarios', requireWhatsApp, ctrl.getDestinatarios);

// Historial de envíos (compartido: cuenta para el filtro "no lo recibieron")
router.get('/envios', requireWhatsApp, ctrl.getEnvios);
router.post('/envios', requireWhatsApp, ctrl.createEnvio);
// ¿Quiénes de estos clientes ya recibieron la plantilla?
router.post('/envios/recibidos', requireWhatsApp, ctrl.getRecibidos);
// Quitar envíos registrados por error (el cliente vuelve a quedar habilitado): sólo admin
router.post('/envios/eliminar', requireAdmin, ctrl.deleteEnvios);
router.delete('/envios/:id', requireAdmin, ctrl.deleteEnvio);

module.exports = router;
