import { useEffect, useState } from 'react'
import api from '../../services/api'
import toast from 'react-hot-toast'

const LIMIT = 50
const fmtFecha = (v) => new Date(v).toLocaleString('es-AR', {
  day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit',
})

// Historial de mensajes enviados, del más reciente al más antiguo
export default function HistorialEnvios() {
  const [envios, setEnvios] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)

  useEffect(() => {
    api.get(`/whatsapp/envios?page=${page}&limit=${LIMIT}`)
      .then(r => { setEnvios(r.data.data); setTotal(r.data.total) })
      .catch(() => toast.error('Error al cargar el historial'))
  }, [page])

  return (
    <div className="card p-0 overflow-hidden">
      <div className="px-5 py-3 border-b border-[#E5E7EB] flex items-center justify-between">
        <h2 className="text-sm font-bold uppercase tracking-wide">Historial de envíos</h2>
        <span className="text-xs text-[#444444]">{total} en total</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm min-w-[720px]">
          <thead>
            <tr className="bg-mimi-50">
              {['Fecha', 'Cliente', 'Plantilla', 'Modo', 'Usuario', 'Mensaje'].map(h => (
                <th key={h} className="text-left py-3 px-4 text-xs font-semibold uppercase tracking-wide text-[#444444]">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {envios.map((e, i) => (
              <tr key={e.id} className={i % 2 === 0 ? 'bg-white' : 'bg-gray-50/50'}>
                <td className="py-2.5 px-4 text-xs text-[#444444] whitespace-nowrap">{fmtFecha(e.created_at)}</td>
                <td className="py-2.5 px-4 font-medium">
                  {e.cliente_nombre || <span className="text-[#AAAAAA]">Eliminado</span>}
                  <span className="block text-xs font-normal text-[#AAAAAA]">{e.telefono}</span>
                </td>
                <td className="py-2.5 px-4 text-xs text-[#444444]">{e.template_nombre || '—'}</td>
                <td className="py-2.5 px-4">
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${e.modo === 'masivo' ? 'bg-blue-100 text-blue-700' : 'bg-green-100 text-green-700'}`}>
                    {e.modo === 'masivo' ? 'Masivo' : 'Individual'}
                  </span>
                </td>
                <td className="py-2.5 px-4 text-xs text-[#444444]">{e.enviado_por_nombre || '—'}</td>
                <td className="py-2.5 px-4 text-xs text-[#444444] max-w-xs truncate" title={e.mensaje}>{e.mensaje}</td>
              </tr>
            ))}
            {envios.length === 0 && <tr><td colSpan="6" className="text-center py-10 text-[#444444]">Todavía no se enviaron mensajes</td></tr>}
          </tbody>
        </table>
      </div>
      {total > LIMIT && (
        <div className="flex justify-end gap-2 px-5 py-3 border-t border-[#E5E7EB]">
          <button disabled={page === 1} onClick={() => setPage(p => p - 1)} className="btn-secondary py-1 px-3 text-xs">Anterior</button>
          <button disabled={page * LIMIT >= total} onClick={() => setPage(p => p + 1)} className="btn-secondary py-1 px-3 text-xs">Siguiente</button>
        </div>
      )}
    </div>
  )
}
