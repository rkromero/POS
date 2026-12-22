import { useState, useEffect, useCallback, useRef } from 'react'
import api from '../../services/api'
import toast from 'react-hot-toast'
import { fmtPts, parseTS, NIVEL_BADGE, TIPO_BADGE, TIPO_LABEL } from './fidelizacionUtils'
import WhatsAppIcon from '../../components/whatsapp/WhatsAppIcon'
import EnviarWhatsAppModal from '../../components/whatsapp/EnviarWhatsAppModal'
import EnvioMasivoModal from '../../components/whatsapp/EnvioMasivoModal'
import ClientesFiltros, { AccionesWhatsApp, FILTROS_INICIALES, buildFiltrosParams } from '../../components/whatsapp/ClientesFiltros'
import { usePlantillasWhatsApp } from '../../components/whatsapp/PlantillaSelector'
import { normalizarTelefonoAR, tiempoRelativo } from '../../utils/whatsapp'

const TH = 'py-3 px-4 text-xs font-semibold uppercase tracking-wide text-[#444444]'

// ── Clientes ───────────────────────────────────────────────────────────────
// soloEnvio: vista para usuarios no admin (cajero/local con permiso de WhatsApp):
// usa /whatsapp/clientes y oculta el detalle y el ajuste de puntos.
export default function Clientes({ soloEnvio = false }) {
  const [clientes, setClientes] = useState([])
  const [total, setTotal] = useState(0)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState(null)
  const [ajusteForm, setAjusteForm] = useState({ puntos: '', notas: '' })
  const [saving, setSaving] = useState(false)
  // WhatsApp
  const [seleccion, setSeleccion] = useState(() => new Map()) // id → cliente (persiste entre páginas)
  const [destinatarios, setDestinatarios] = useState([])
  const [waIndividual, setWaIndividual] = useState(null)
  const [waMasivo, setWaMasivo] = useState(null) // { titulo, clientes }
  const [filtros, setFiltros] = useState(FILTROS_INICIALES)
  const [nTildar, setNTildar] = useState(100)
  const plantillas = usePlantillasWhatsApp()
  const reqClientes = useRef(0)
  const reqDest = useRef(0)

  const qs = buildFiltrosParams(search, filtros).toString()
  const filtrado = qs !== ''

  // Ignora respuestas viejas si el usuario cambió los filtros mientras tanto
  const load = useCallback(async () => {
    const n = ++reqClientes.current
    try {
      const base = soloEnvio ? '/whatsapp/clientes' : '/loyalty/clientes'
      const r = await api.get(`${base}?${qs}${qs && '&'}page=${page}&limit=30`)
      if (n === reqClientes.current) { setClientes(r.data.data); setTotal(r.data.total) }
    } catch (err) { if (n === reqClientes.current) toast.error(err.response?.data?.error || 'Error al cargar clientes') }
  }, [qs, page, soloEnvio])

  // Todos los clientes filtrados con WhatsApp (mismo orden que la tabla)
  const loadDestinatarios = useCallback(() => {
    const n = ++reqDest.current
    api.get(`/whatsapp/destinatarios?${qs}`)
      .then(r => { if (n === reqDest.current) setDestinatarios(r.data) })
      .catch(() => { if (n === reqDest.current) setDestinatarios([]) })
  }, [qs])

  useEffect(() => { load() }, [load])
  useEffect(() => { loadDestinatarios() }, [loadDestinatarios])

  const cambiarFiltros = (f) => { setFiltros(f); setPage(1) }

  const validosFiltrados = destinatarios.filter(d => normalizarTelefonoAR(d.whatsapp))
  const totalValidos = validosFiltrados.length

  const tildarPrimeros = () => {
    const n = parseInt(nTildar, 10)
    if (!(n > 0)) return
    const elegidos = validosFiltrados.slice(0, n)
    setSeleccion(new Map(elegidos.map(c => [c.id, c])))
    toast.success(`${elegidos.length} cliente${elegidos.length !== 1 ? 's' : ''} tildado${elegidos.length !== 1 ? 's' : ''}`)
  }

  // Al cerrar el envío masivo: destildar a quienes se les abrió el chat y recargar
  const cerrarMasivo = (enviadosIds = []) => {
    setWaMasivo(null)
    if (enviadosIds.length) {
      setSeleccion(prev => {
        const m = new Map(prev)
        enviadosIds.forEach(id => m.delete(id))
        return m
      })
    }
    despuesDeEnviar()
  }

  const validosPagina = clientes.filter(c => normalizarTelefonoAR(c.whatsapp))
  const todosPaginaSel = validosPagina.length > 0 && validosPagina.every(c => seleccion.has(c.id))

  const toggleSel = (c) => setSeleccion(prev => {
    const m = new Map(prev)
    if (m.has(c.id)) m.delete(c.id); else m.set(c.id, c)
    return m
  })
  const togglePagina = () => setSeleccion(prev => {
    const m = new Map(prev)
    validosPagina.forEach(c => (todosPaginaSel ? m.delete(c.id) : m.set(c.id, c)))
    return m
  })

  const despuesDeEnviar = () => { load(); loadDestinatarios() }

  const openDetail = async (c) => {
    const r = await api.get(`/loyalty/clientes/${c.id}`)
    setSelected(r.data)
  }

  const handleAjuste = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      const r = await api.post(`/loyalty/clientes/${selected.id}/ajuste`, ajusteForm)
      setSelected(prev => ({ ...prev, ...r.data }))
      setAjusteForm({ puntos: '', notas: '' })
      toast.success('Puntos ajustados')
      load()
    } catch (err) { toast.error(err.response?.data?.error || 'Error') }
    finally { setSaving(false) }
  }

  if (selected) return (
    <div className="space-y-4 max-w-2xl">
      <button onClick={() => setSelected(null)} className="text-mimi-500 text-sm hover:underline">← Volver</button>
      <div className="card p-5">
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-lg font-bold">{selected.nombre}</h2>
            <p className="text-sm text-[#444444]">{selected.whatsapp && `📱 ${selected.whatsapp}`} {selected.email && `· ✉️ ${selected.email}`}</p>
          </div>
          <div className="text-right">
            <p className="text-2xl font-bold text-mimi-500">{fmtPts(selected.puntos_vigentes)} pts</p>
            <span className={`text-xs px-2.5 py-1 rounded-full font-semibold ${NIVEL_BADGE[selected.nivel] || ''}`}>{selected.nivel}</span>
          </div>
        </div>
        <p className="text-xs text-[#444444] mt-1">Total histórico: {fmtPts(selected.puntos_total_historico)} pts</p>
      </div>

      <div className="card p-5">
        <h3 className="text-sm font-bold uppercase tracking-wide mb-3">Ajuste manual de puntos</h3>
        <form onSubmit={handleAjuste} className="flex gap-2 items-end">
          <div className="flex-1">
            <label className="text-xs text-[#444444] mb-1 block">Puntos (positivo = sumar, negativo = restar)</label>
            <input type="number" className="input-field text-sm" placeholder="ej: 500 o -200" value={ajusteForm.puntos} onChange={e => setAjusteForm(f => ({ ...f, puntos: e.target.value }))} required />
          </div>
          <div className="flex-1">
            <label className="text-xs text-[#444444] mb-1 block">Motivo</label>
            <input className="input-field text-sm" placeholder="Motivo del ajuste" value={ajusteForm.notas} onChange={e => setAjusteForm(f => ({ ...f, notas: e.target.value }))} />
          </div>
          <button type="submit" disabled={saving} className="btn-primary py-2.5 px-4 shrink-0">Aplicar</button>
        </form>
      </div>

      <div className="card p-0 overflow-hidden">
        <div className="px-5 py-3 border-b border-[#E5E7EB]">
          <h3 className="text-sm font-bold uppercase tracking-wide">Movimientos</h3>
        </div>
        <div className="divide-y divide-[#E5E7EB] max-h-80 overflow-auto">
          {selected.movimientos?.map(m => (
            <div key={m.id} className="flex items-center justify-between px-5 py-2.5">
              <div>
                <span className={`text-xs px-2 py-0.5 rounded-full font-medium mr-2 ${TIPO_BADGE[m.tipo] || ''}`}>{TIPO_LABEL[m.tipo]}</span>
                <span className="text-xs text-[#444444]">{m.notas || m.beneficio_nombre || ''}</span>
                <p className="text-xs text-[#AAAAAA] mt-0.5">{parseTS(m.created_at).toLocaleDateString('es-AR')}</p>
              </div>
              <span className={`text-sm font-bold ${m.puntos > 0 ? 'text-green-600' : 'text-red-500'}`}>
                {m.puntos > 0 ? '+' : ''}{fmtPts(m.puntos)}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )

  return (
    <div className="space-y-4">
      <div className="card p-4 space-y-3">
        <input className="input-field" placeholder="Buscar por nombre, WhatsApp o email..." value={search} onChange={e => { setSearch(e.target.value); setPage(1) }} />
        <ClientesFiltros plantillas={plantillas} filtros={filtros} onChange={cambiarFiltros} />
        <AccionesWhatsApp
          nTildar={nTildar} setNTildar={setNTildar} onTildar={tildarPrimeros}
          totalValidos={totalValidos} seleccionCount={seleccion.size} onLimpiar={() => setSeleccion(new Map())}
          filtrado={filtrado}
          onEnviarSeleccionados={() => setWaMasivo({ titulo: `Enviar a seleccionados (${seleccion.size})`, clientes: [...seleccion.values()] })}
          onEnviarTodos={() => setWaMasivo({ titulo: `${filtrado ? 'Enviar a todos los filtrados' : 'Enviar a todos'} (${totalValidos})`, clientes: destinatarios })}
        />
      </div>
      <div className="card p-0">
        <div className="overflow-x-auto">
        <table className="w-full text-sm min-w-[820px]">
          <thead>
            <tr className="bg-mimi-50">
              <th className="py-3 pl-4 pr-1 w-8">
                <input type="checkbox" className="rounded text-mimi-500 focus:ring-mimi-500" title="Seleccionar esta página"
                  checked={todosPaginaSel} disabled={validosPagina.length === 0} onChange={togglePagina} />
              </th>
              <th className={`text-left ${TH}`}>Cliente</th>
              <th className={`text-left ${TH}`}>Contacto</th>
              <th className={`text-left ${TH}`}>Nivel</th>
              <th className={`text-right ${TH}`}>Puntos vigentes</th>
              <th className={`text-left ${TH}`}>Último envío</th>
              <th className="py-3 px-4"></th>
            </tr>
          </thead>
          <tbody>
            {clientes.map((c, i) => {
              const valido = !!normalizarTelefonoAR(c.whatsapp)
              const ultimo = tiempoRelativo(c.ultimo_whatsapp)
              return (
                <tr key={c.id} className={i % 2 === 0 ? 'bg-white' : 'bg-gray-50/50'}>
                  <td className="py-3 pl-4 pr-1">
                    <input type="checkbox" className="rounded text-mimi-500 focus:ring-mimi-500 disabled:opacity-40"
                      checked={seleccion.has(c.id)} disabled={!valido} onChange={() => toggleSel(c)}
                      title={valido ? '' : 'Sin WhatsApp válido'} />
                  </td>
                  <td className="py-3 px-4 font-medium text-[#111111]">{c.nombre}</td>
                  <td className="py-3 px-4 text-[#444444] text-xs">{c.whatsapp && `📱 ${c.whatsapp}`}{c.whatsapp && c.email && ' · '}{c.email && `✉️ ${c.email}`}</td>
                  <td className="py-3 px-4"><span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${NIVEL_BADGE[c.nivel] || ''}`}>{c.nivel}</span></td>
                  <td className="py-3 px-4 text-right font-bold text-mimi-500">{fmtPts(c.puntos_vigentes)}</td>
                  <td className="py-3 px-4 text-xs text-[#444444]" title={c.ultimo_whatsapp ? new Date(c.ultimo_whatsapp).toLocaleString('es-AR') : ''}>
                    {ultimo || <span className="text-[#AAAAAA]">—</span>}
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center justify-end gap-3">
                      <button onClick={() => valido && setWaIndividual(c)} disabled={!valido}
                        title={valido ? 'Enviar WhatsApp' : 'Sin número de WhatsApp válido'}
                        className="p-1.5 rounded-lg hover:bg-green-50 disabled:cursor-not-allowed disabled:hover:bg-transparent">
                        <WhatsAppIcon className="w-5 h-5" color={valido ? '#25D366' : '#D1D5DB'} />
                      </button>
                      {!soloEnvio && <button onClick={() => openDetail(c)} className="text-mimi-500 hover:underline text-xs font-medium whitespace-nowrap">Ver detalle</button>}
                    </div>
                  </td>
                </tr>
              )
            })}
            {clientes.length === 0 && <tr><td colSpan="7" className="text-center py-10 text-[#444444]">{filtrado ? 'Ningún cliente coincide con la búsqueda o los filtros' : 'No hay clientes registrados aún'}</td></tr>}
          </tbody>
        </table>
        </div>
      </div>
      {total > 30 && (
        <div className="flex justify-between items-center text-sm text-[#444444]">
          <span>{total} clientes</span>
          <div className="flex gap-2">
            <button disabled={page === 1} onClick={() => setPage(p => p - 1)} className="btn-secondary py-1 px-3 text-xs">Anterior</button>
            <button disabled={page * 30 >= total} onClick={() => setPage(p => p + 1)} className="btn-secondary py-1 px-3 text-xs">Siguiente</button>
          </div>
        </div>
      )}

      {waIndividual && (
        <EnviarWhatsAppModal cliente={waIndividual} onClose={() => setWaIndividual(null)} onSent={despuesDeEnviar} />
      )}
      {waMasivo && (
        <EnvioMasivoModal titulo={waMasivo.titulo} clientes={waMasivo.clientes}
          onClose={cerrarMasivo} />
      )}
    </div>
  )
}
