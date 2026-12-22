import WhatsAppIcon from './WhatsAppIcon'

export const FILTROS_INICIALES = { template_id: '', recibido: 'no', sin_envio_dias: '' }

const esEnteroPositivo = (v) => /^\d+$/.test(String(v).trim()) && Number(v) > 0

/** Query params de búsqueda + filtros (sólo los que están activos y son válidos). */
export function buildFiltrosParams(search, filtros) {
  const p = new URLSearchParams()
  if (search && search.trim()) p.set('search', search.trim())
  if (esEnteroPositivo(filtros.template_id)) {
    p.set('template_id', String(filtros.template_id))
    p.set('recibido', filtros.recibido === 'si' ? 'si' : 'no')
  }
  if (esEnteroPositivo(filtros.sin_envio_dias)) p.set('sin_envio_dias', String(Number(filtros.sin_envio_dias)))
  return p
}

export const hayFiltros = (search, filtros) => [...buildFiltrosParams(search, filtros).keys()].length > 0

// Filtros por mensaje recibido y por días sin mensajes
export default function ClientesFiltros({ plantillas, filtros, onChange }) {
  const set = (k, v) => onChange({ ...filtros, [k]: v })
  const activos = filtros.template_id || filtros.sin_envio_dias
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
      <label className="flex items-center gap-2">
        <span className="text-[#444444] font-medium">Mensaje:</span>
        <select className="input-field py-1.5 w-auto max-w-[220px] text-sm" value={filtros.template_id}
          onChange={e => onChange({ ...filtros, template_id: e.target.value, recibido: 'no' })}>
          <option value="">Todos (sin filtrar)</option>
          {(plantillas || []).map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}
        </select>
      </label>
      {filtros.template_id && (
        <select className="input-field py-1.5 w-auto text-sm" value={filtros.recibido} onChange={e => set('recibido', e.target.value)}>
          <option value="no">No lo recibieron</option>
          <option value="si">Ya lo recibieron</option>
        </select>
      )}
      <label className="flex items-center gap-2">
        <span className="text-[#444444]">Sin mensajes en los últimos</span>
        <input type="number" min="1" max="3650" className="input-field py-1.5 w-20 text-sm" placeholder="—"
          value={filtros.sin_envio_dias} onChange={e => set('sin_envio_dias', e.target.value)} />
        <span className="text-[#444444]">días</span>
      </label>
      {activos && (
        <button onClick={() => onChange(FILTROS_INICIALES)} className="text-xs text-mimi-500 hover:underline">Quitar filtros</button>
      )}
    </div>
  )
}

// Barra de acciones: tildar los primeros N, selección y envíos masivos
export function AccionesWhatsApp({
  nTildar, setNTildar, onTildar, totalValidos, seleccionCount, onLimpiar,
  onEnviarSeleccionados, onEnviarTodos, filtrado,
}) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <div className="flex items-center gap-1.5">
        <button onClick={onTildar} disabled={totalValidos === 0 || !(Number(nTildar) > 0)}
          className="btn-secondary py-1.5 px-3 text-sm">Tildar los primeros</button>
        <input type="number" min="1" className="input-field py-1.5 w-20 text-sm" value={nTildar}
          onChange={e => setNTildar(e.target.value)} />
      </div>
      {seleccionCount > 0 && (
        <span className="text-[#444444]">
          <b>{seleccionCount}</b> seleccionado{seleccionCount !== 1 && 's'} ·{' '}
          <button onClick={onLimpiar} className="text-mimi-500 hover:underline">Limpiar selección</button>
        </span>
      )}
      <div className="flex flex-wrap gap-2 sm:ml-auto">
        <button disabled={seleccionCount === 0} onClick={onEnviarSeleccionados}
          className="inline-flex items-center gap-1.5 border border-[#25D366] text-[#128C4B] hover:bg-green-50 font-semibold py-2 px-3 rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
          <WhatsAppIcon className="w-4 h-4" /> Enviar a seleccionados ({seleccionCount})
        </button>
        <button disabled={totalValidos === 0} onClick={onEnviarTodos}
          className="inline-flex items-center gap-1.5 bg-[#25D366] hover:bg-[#1EBE5A] text-white font-semibold py-2 px-3 rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
          <WhatsAppIcon className="w-4 h-4" color="#FFFFFF" /> {filtrado ? 'Enviar a todos los filtrados' : 'Enviar a todos'} ({totalValidos})
        </button>
      </div>
    </div>
  )
}
