import { useEffect, useState } from 'react'
import api from '../../services/api'
import toast from 'react-hot-toast'
import WhatsAppIcon from './WhatsAppIcon'
import PlantillaEditorModal from './PlantillaEditorModal'
import HistorialEnvios from './HistorialEnvios'
import { getModoApertura, setModoApertura } from '../../utils/whatsapp'

// Pestaña "Mensajes WhatsApp": plantillas, preferencia de apertura e historial
export default function MensajesWhatsApp() {
  const [plantillas, setPlantillas] = useState([])
  const [editor, setEditor] = useState(null) // null | { plantilla } (plantilla null = nueva)
  const [modo, setModo] = useState(getModoApertura())

  const load = () => api.get('/whatsapp/templates')
    .then(r => setPlantillas(r.data))
    .catch(() => toast.error('Error al cargar las plantillas'))
  useEffect(() => { load() }, [])

  const cambiarModo = (m) => { setModoApertura(m); setModo(m) }

  const eliminar = async (p) => {
    if (!window.confirm(`¿Eliminar la plantilla "${p.nombre}"?`)) return
    try {
      await api.delete(`/whatsapp/templates/${p.id}`)
      toast.success('Plantilla eliminada')
      load()
    } catch (err) { toast.error(err.response?.data?.error || 'Error al eliminar') }
  }

  return (
    <div className="space-y-5">
      <div className="card p-4 flex flex-wrap items-center gap-x-5 gap-y-2">
        <span className="flex items-center gap-2 text-sm font-semibold"><WhatsAppIcon className="w-5 h-5" /> Abrir con:</span>
        {[{ id: 'app', label: 'App de escritorio' }, { id: 'web', label: 'WhatsApp Web' }].map(o => (
          <label key={o.id} className="flex items-center gap-2 text-sm cursor-pointer">
            <input type="radio" name="wa_modo" className="text-mimi-500 focus:ring-mimi-500"
              checked={modo === o.id} onChange={() => cambiarModo(o.id)} />
            {o.label}
          </label>
        ))}
        <span className="text-xs text-[#AAAAAA] w-full sm:w-auto">En celulares siempre se usa wa.me. Se guarda en este navegador.</span>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold uppercase tracking-wide">Plantillas de mensaje</h2>
          <button onClick={() => setEditor({ plantilla: null })} className="btn-primary">+ Nueva plantilla</button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {plantillas.map(p => (
            <div key={p.id} className="card p-4 flex flex-col gap-2">
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-semibold text-[#111111]">{p.nombre}</h3>
                <div className="flex gap-3 shrink-0">
                  <button onClick={() => setEditor({ plantilla: p })} className="text-mimi-500 hover:underline text-xs font-medium">Editar</button>
                  <button onClick={() => eliminar(p)} className="text-red-500 hover:underline text-xs font-medium">Eliminar</button>
                </div>
              </div>
              <p className="text-sm text-[#444444] whitespace-pre-wrap line-clamp-4">{p.mensaje}</p>
            </div>
          ))}
          {plantillas.length === 0 && (
            <p className="text-sm text-[#444444] col-span-full text-center py-8 card">
              No hay plantillas. Creá la primera para empezar a enviar mensajes.
            </p>
          )}
        </div>
      </div>

      <HistorialEnvios />

      {editor && (
        <PlantillaEditorModal plantilla={editor.plantilla} onClose={() => setEditor(null)}
          onSaved={() => { setEditor(null); load() }} />
      )}
    </div>
  )
}
