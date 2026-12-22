import { useRef, useState } from 'react'
import api from '../../services/api'
import toast from 'react-hot-toast'
import { VARIABLES_MENSAJE, renderMensaje } from '../../utils/whatsapp'

const CLIENTE_EJEMPLO = { nombre: 'María Pérez', puntos_vigentes: 12500, nivel: 'Plata' }

// Crear / editar una plantilla de mensaje
export default function PlantillaEditorModal({ plantilla, onClose, onSaved }) {
  const [nombre, setNombre] = useState(plantilla?.nombre || '')
  const [mensaje, setMensaje] = useState(plantilla?.mensaje || '')
  const [saving, setSaving] = useState(false)
  const textareaRef = useRef(null)

  // Inserta la variable donde está el cursor
  const insertarVariable = (key) => {
    const token = `{${key}}`
    const el = textareaRef.current
    if (!el) { setMensaje(m => m + token); return }
    const start = el.selectionStart ?? mensaje.length
    const end = el.selectionEnd ?? mensaje.length
    const nuevo = mensaje.slice(0, start) + token + mensaje.slice(end)
    if (nuevo.length > 4000) return
    setMensaje(nuevo)
    requestAnimationFrame(() => {
      el.focus()
      el.setSelectionRange(start + token.length, start + token.length)
    })
  }

  const guardar = async (e) => {
    e.preventDefault()
    if (!nombre.trim() || !mensaje.trim()) return toast.error('Completá el nombre y el mensaje')
    setSaving(true)
    try {
      const body = { nombre: nombre.trim(), mensaje }
      if (plantilla) await api.put(`/whatsapp/templates/${plantilla.id}`, body)
      else await api.post('/whatsapp/templates', body)
      toast.success(plantilla ? 'Plantilla actualizada' : 'Plantilla creada')
      onSaved()
    } catch (err) {
      toast.error(err.response?.data?.error || 'Error al guardar la plantilla')
    } finally { setSaving(false) }
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="card w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <h2 className="text-lg font-bold mb-4">{plantilla ? 'Editar plantilla' : 'Nueva plantilla'}</h2>
        <form onSubmit={guardar} className="space-y-3">
          <div>
            <label className="text-sm font-medium mb-1 block">Nombre *</label>
            <input className="input-field" maxLength={100} value={nombre} placeholder="ej: Recordatorio de puntos"
              onChange={e => setNombre(e.target.value)} required />
          </div>
          <div>
            <label className="text-sm font-medium mb-1 block">Mensaje *</label>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {VARIABLES_MENSAJE.map(v => (
                <button key={v.key} type="button" onClick={() => insertarVariable(v.key)} title={v.label}
                  className="text-xs px-2.5 py-1 rounded-full bg-mimi-50 text-mimi-600 border border-mimi-100 hover:bg-mimi-100 font-mono">
                  {`{${v.key}}`}
                </button>
              ))}
            </div>
            <textarea ref={textareaRef} className="input-field text-sm min-h-[140px]" maxLength={4000} value={mensaje}
              placeholder="Hola {primer_nombre}! Tenés {puntos} puntos para canjear en Mimí..."
              onChange={e => setMensaje(e.target.value)} required />
            <p className="text-xs text-[#AAAAAA] text-right">{mensaje.length}/4000</p>
          </div>
          <div>
            <p className="text-xs text-[#444444] mb-1">Vista previa (cliente de ejemplo)</p>
            <div className="text-sm whitespace-pre-wrap bg-[#E7FFDB] border border-green-200 rounded-xl px-3 py-2 min-h-[44px]">
              {renderMensaje(mensaje, CLIENTE_EJEMPLO) || <span className="text-[#AAAAAA]">El mensaje aparecerá acá</span>}
            </div>
          </div>
          <div className="flex gap-2 pt-2">
            <button type="submit" disabled={saving} className="btn-primary flex-1">Guardar</button>
            <button type="button" onClick={onClose} className="btn-secondary flex-1">Cancelar</button>
          </div>
        </form>
      </div>
    </div>
  )
}
