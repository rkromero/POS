import { useState } from 'react'
import api from '../../services/api'
import toast from 'react-hot-toast'
import WhatsAppIcon from './WhatsAppIcon'
import PlantillaSelector, { usePlantillasWhatsApp } from './PlantillaSelector'
import { normalizarTelefonoAR, renderMensaje, abrirWhatsApp } from '../../utils/whatsapp'

// Envío individual: elegir plantilla, revisar el texto y abrir el chat
export default function EnviarWhatsAppModal({ cliente, onClose, onSent }) {
  const plantillas = usePlantillasWhatsApp()
  const [plantillaId, setPlantillaId] = useState(null)
  const [texto, setTexto] = useState('')
  const [enviando, setEnviando] = useState(false)
  const phone = normalizarTelefonoAR(cliente.whatsapp)

  const elegir = (p) => {
    setPlantillaId(p.id)
    setTexto(renderMensaje(p.mensaje, cliente))
  }

  const enviar = async () => {
    if (!phone || !texto.trim()) return
    // Abrir primero, dentro del click, para que el navegador no lo bloquee
    const abierto = abrirWhatsApp(phone, texto)
    if (!abierto) toast.error('El navegador bloqueó la ventana de WhatsApp. Habilitá las ventanas emergentes.')
    setEnviando(true)
    try {
      await api.post('/whatsapp/envios', {
        client_id: cliente.id, template_id: plantillaId, telefono: phone, mensaje: texto, modo: 'individual',
      })
      toast.success('Chat abierto. Presioná enviar en WhatsApp.')
      onSent?.()
      onClose()
    } catch (err) {
      toast.error(err.response?.data?.error || 'No se pudo registrar el envío')
    } finally { setEnviando(false) }
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="card w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center gap-2 mb-1">
          <WhatsAppIcon className="w-6 h-6" />
          <h2 className="text-lg font-bold">Enviar WhatsApp</h2>
        </div>
        <p className="text-sm text-[#444444] mb-4">
          {cliente.nombre} · <span className="font-mono">{cliente.whatsapp}</span>
          {phone && <span className="text-xs text-[#AAAAAA]"> (+{phone})</span>}
        </p>

        <div className="space-y-4">
          <div>
            <label className="text-sm font-medium mb-1 block">Plantilla</label>
            <PlantillaSelector plantillas={plantillas} value={plantillaId} onChange={elegir} />
          </div>
          <div>
            <label className="text-sm font-medium mb-1 block">Mensaje (podés editarlo antes de enviar)</label>
            <textarea className="input-field text-sm min-h-[140px]" maxLength={4000} value={texto}
              placeholder="Elegí una plantilla o escribí el mensaje..."
              onChange={e => setTexto(e.target.value)} />
            <p className="text-xs text-[#AAAAAA] text-right">{texto.length}/4000</p>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={enviar} disabled={enviando || !phone || !texto.trim()}
              className="flex-1 inline-flex items-center justify-center gap-2 bg-[#25D366] hover:bg-[#1EBE5A] text-white font-semibold py-2 px-4 rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
              <WhatsAppIcon className="w-5 h-5" color="#FFFFFF" /> Enviar
            </button>
            <button type="button" onClick={onClose} className="btn-secondary flex-1">Cancelar</button>
          </div>
        </div>
      </div>
    </div>
  )
}
