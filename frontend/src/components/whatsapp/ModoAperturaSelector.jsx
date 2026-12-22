import { useState } from 'react'
import WhatsAppIcon from './WhatsAppIcon'
import { getModoApertura, setModoApertura } from '../../utils/whatsapp'

const OPCIONES = [{ id: 'app', label: 'App de escritorio' }, { id: 'web', label: 'WhatsApp Web' }]

// "Abrir con: App de escritorio / WhatsApp Web" (se guarda en este navegador)
export default function ModoAperturaSelector() {
  const [modo, setModo] = useState(getModoApertura())
  const cambiar = (m) => { setModoApertura(m); setModo(m) }
  return (
    <div className="card p-4 flex flex-wrap items-center gap-x-5 gap-y-2">
      <span className="flex items-center gap-2 text-sm font-semibold"><WhatsAppIcon className="w-5 h-5" /> Abrir con:</span>
      {OPCIONES.map(o => (
        <label key={o.id} className="flex items-center gap-2 text-sm cursor-pointer">
          <input type="radio" name="wa_modo" className="text-mimi-500 focus:ring-mimi-500"
            checked={modo === o.id} onChange={() => cambiar(o.id)} />
          {o.label}
        </label>
      ))}
      <span className="text-xs text-[#AAAAAA] w-full sm:w-auto">En celulares siempre se usa wa.me. Se guarda en este navegador.</span>
    </div>
  )
}
