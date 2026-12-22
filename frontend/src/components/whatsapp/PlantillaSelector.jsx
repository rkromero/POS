import { useEffect, useState } from 'react'
import api from '../../services/api'
import toast from 'react-hot-toast'
import { useAuth } from '../../context/AuthContext'

// Carga las plantillas activas de WhatsApp
export function usePlantillasWhatsApp() {
  const [plantillas, setPlantillas] = useState(null)
  useEffect(() => {
    let vivo = true
    api.get('/whatsapp/templates')
      .then(r => { if (vivo) setPlantillas(r.data) })
      .catch(() => { if (vivo) { setPlantillas([]); toast.error('Error al cargar las plantillas') } })
    return () => { vivo = false }
  }, [])
  return plantillas
}

// Lista de plantillas para elegir una (radio)
export default function PlantillaSelector({ plantillas, value, onChange }) {
  const { user } = useAuth()
  if (plantillas === null) return <p className="text-sm text-[#444444] py-2">Cargando plantillas...</p>
  if (plantillas.length === 0) {
    return (
      <p className="text-sm text-[#444444] bg-mimi-50 rounded-xl px-3 py-2">
        {user?.role === 'admin'
          ? <>No hay plantillas. Creá una en la pestaña <b>Mensajes WhatsApp</b>.</>
          : 'No hay mensajes cargados. Pedile al administrador que cargue mensajes.'}
      </p>
    )
  }
  return (
    <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
      {plantillas.map(p => (
        <label key={p.id}
          className={`flex items-start gap-2 p-2.5 rounded-xl border cursor-pointer transition-colors ${value === p.id ? 'border-mimi-500 bg-mimi-50' : 'border-[#E5E7EB] hover:bg-gray-50'}`}>
          <input type="radio" name="plantilla_wa" className="mt-0.5 text-mimi-500 focus:ring-mimi-500"
            checked={value === p.id} onChange={() => onChange(p)} />
          <span className="min-w-0">
            <span className="block text-sm font-semibold text-[#111111]">{p.nombre}</span>
            <span className="block text-xs text-[#444444] truncate">{p.mensaje}</span>
          </span>
        </label>
      ))}
    </div>
  )
}
