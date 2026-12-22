import { useCallback, useEffect, useState } from 'react'
import api from '../../services/api'
import toast from 'react-hot-toast'
import { useAuth } from '../../context/AuthContext'

const LIMIT = 50
const fmtFecha = (v) => new Date(v).toLocaleString('es-AR', {
  day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit',
})
const TH = 'text-left py-3 px-4 text-xs font-semibold uppercase tracking-wide text-[#444444]'

// Historial de mensajes enviados, del más reciente al más antiguo.
// El admin puede quitar envíos registrados por error: el cliente vuelve a quedar
// habilitado para el filtro "No lo recibieron".
export default function HistorialEnvios() {
  const { user } = useAuth()
  const esAdmin = user?.role === 'admin'
  const [envios, setEnvios] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [sel, setSel] = useState(() => new Set())
  const [borrando, setBorrando] = useState(false)

  const load = useCallback(() => {
    api.get(`/whatsapp/envios?page=${page}&limit=${LIMIT}`)
      .then(r => { setEnvios(r.data.data); setTotal(r.data.total); setSel(new Set()) })
      .catch(() => toast.error('Error al cargar el historial'))
  }, [page])
  useEffect(() => { load() }, [load])

  const toggle = (id) => setSel(prev => {
    const s = new Set(prev)
    if (s.has(id)) s.delete(id); else s.add(id)
    return s
  })
  const todos = envios.length > 0 && envios.every(e => sel.has(e.id))
  const toggleTodos = () => setSel(todos ? new Set() : new Set(envios.map(e => e.id)))

  const quitarUno = async (e) => {
    if (!window.confirm(`¿Quitar el envío a ${e.cliente_nombre || 'este cliente'} del ${fmtFecha(e.created_at)}?\n\nEl cliente vuelve a quedar habilitado para recibir este mensaje.`)) return
    try {
      await api.delete(`/whatsapp/envios/${e.id}`)
      toast.success('Envío quitado')
      load()
    } catch (err) { toast.error(err.response?.data?.error || 'No se pudo quitar el envío') }
  }

  const quitarSeleccionados = async () => {
    const ids = [...sel]
    if (ids.length === 0) return
    if (!window.confirm(`¿Quitar ${ids.length} envío${ids.length !== 1 ? 's' : ''} del historial?\n\nEsos clientes vuelven a quedar habilitados para recibir el mensaje.`)) return
    setBorrando(true)
    try {
      const r = await api.post('/whatsapp/envios/eliminar', { ids })
      toast.success(`${r.data.eliminados} envío${r.data.eliminados !== 1 ? 's' : ''} quitado${r.data.eliminados !== 1 ? 's' : ''}`)
      load()
    } catch (err) { toast.error(err.response?.data?.error || 'No se pudieron quitar los envíos') }
    finally { setBorrando(false) }
  }

  const columnas = esAdmin ? 8 : 6

  return (
    <div className="card p-0 overflow-hidden">
      <div className="px-5 py-3 border-b border-[#E5E7EB] flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-bold uppercase tracking-wide">Historial de envíos</h2>
        <div className="flex items-center gap-3">
          {esAdmin && sel.size > 0 && (
            <button onClick={quitarSeleccionados} disabled={borrando}
              className="text-xs font-semibold py-1.5 px-3 rounded-xl border border-red-300 text-red-600 hover:bg-red-50 disabled:opacity-50">
              Quitar seleccionados ({sel.size})
            </button>
          )}
          <span className="text-xs text-[#444444]">{total} en total</span>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm min-w-[760px]">
          <thead>
            <tr className="bg-mimi-50">
              {esAdmin && (
                <th className="py-3 pl-4 pr-1 w-8">
                  <input type="checkbox" className="rounded text-mimi-500 focus:ring-mimi-500" title="Seleccionar esta página"
                    checked={todos} disabled={envios.length === 0} onChange={toggleTodos} />
                </th>
              )}
              {['Fecha', 'Cliente', 'Plantilla', 'Modo', 'Usuario', 'Mensaje'].map(h => <th key={h} className={TH}>{h}</th>)}
              {esAdmin && <th className="py-3 px-4"></th>}
            </tr>
          </thead>
          <tbody>
            {envios.map((e, i) => (
              <tr key={e.id} className={i % 2 === 0 ? 'bg-white' : 'bg-gray-50/50'}>
                {esAdmin && (
                  <td className="py-2.5 pl-4 pr-1">
                    <input type="checkbox" className="rounded text-mimi-500 focus:ring-mimi-500" checked={sel.has(e.id)} onChange={() => toggle(e.id)} />
                  </td>
                )}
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
                {esAdmin && (
                  <td className="py-2.5 px-4 text-right">
                    <button onClick={() => quitarUno(e)} className="text-red-500 hover:underline text-xs font-medium">Quitar</button>
                  </td>
                )}
              </tr>
            ))}
            {envios.length === 0 && <tr><td colSpan={columnas} className="text-center py-10 text-[#444444]">Todavía no se enviaron mensajes</td></tr>}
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
