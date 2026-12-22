import { useEffect, useMemo, useRef, useState } from 'react'
import api from '../../services/api'
import toast from 'react-hot-toast'
import WhatsAppIcon from './WhatsAppIcon'
import PlantillaSelector, { usePlantillasWhatsApp } from './PlantillaSelector'
import {
  normalizarTelefonoAR, renderMensaje, abrirWhatsApp, esperaAleatoria, formatDuracion,
} from '../../utils/whatsapp'

const ESTADO_BADGE = {
  pendiente: 'bg-gray-100 text-gray-500',
  enviado: 'bg-green-100 text-green-700',
  saltado: 'bg-amber-100 text-amber-700',
}
const ESTADO_LABEL = { pendiente: 'Pendiente', enviado: 'Abierto', saltado: 'Saltado' }

const fmtReloj = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

// Envío masivo: abre los chats de a uno, con una espera aleatoria entre cada uno
export default function EnvioMasivoModal({ clientes, titulo, onClose }) {
  const plantillas = usePlantillasWhatsApp()
  const [plantilla, setPlantilla] = useState(null)
  const [minSeg, setMinSeg] = useState(30)
  const [maxSeg, setMaxSeg] = useState(60)
  const [fase, setFase] = useState('config') // config | cola | fin
  const [items, setItems] = useState([])
  const [idx, setIdx] = useState(0)
  const [deadline, setDeadline] = useState(null)
  const [restantePausa, setRestantePausa] = useState(null)
  const [pausado, setPausado] = useState(false)
  const [bloqueado, setBloqueado] = useState(false)
  const [now, setNow] = useState(Date.now())
  const registrados = useRef(new Set())
  const pausadoRef = useRef(false)

  const { validos, omitidos } = useMemo(() => {
    const validos = [], omitidos = []
    for (const c of clientes) {
      const phone = normalizarTelefonoAR(c.whatsapp)
      if (phone) validos.push({ cliente: c, phone })
      else omitidos.push(c)
    }
    return { validos, omitidos }
  }, [clientes])

  // Protección: quienes ya recibieron la plantilla elegida se omiten por defecto
  const [yaRecibieron, setYaRecibieron] = useState(() => new Set())
  const [verificando, setVerificando] = useState(false)
  const [verifError, setVerifError] = useState(null)
  const [enviarIgual, setEnviarIgual] = useState(false)
  const [reintento, setReintento] = useState(0)

  useEffect(() => {
    setYaRecibieron(new Set())
    setVerifError(null)
    if (!plantilla || validos.length === 0) return
    let vivo = true
    setVerificando(true)
    api.post('/whatsapp/envios/recibidos', { client_ids: validos.map(v => v.cliente.id), template_id: plantilla.id })
      .then(r => { if (vivo) setYaRecibieron(new Set(r.data.ids)) })
      .catch(err => { if (vivo) setVerifError(err.response?.data?.error || 'No se pudo verificar quiénes ya recibieron el mensaje') })
      .finally(() => { if (vivo) setVerificando(false) })
    return () => { vivo = false }
  }, [plantilla, validos, reintento])

  const repetidos = validos.filter(v => yaRecibieron.has(v.cliente.id)).length
  const cola = enviarIgual ? validos : validos.filter(v => !yaRecibieron.has(v.cliente.id))

  // Avisa al padre a quiénes se les abrió el chat (para destildarlos y recargar)
  const cerrarFinal = () => onClose([...registrados.current])

  const lo = Math.max(1, Math.min(Number(minSeg) || 0, Number(maxSeg) || 0))
  const hi = Math.max(lo, Number(maxSeg) || 0, Number(minSeg) || 0)
  const estimado = Math.max(0, cola.length - 1) * ((lo + hi) / 2)

  // Reloj de la cuenta regresiva (se limpia al pausar, cancelar o desmontar)
  useEffect(() => {
    if (fase !== 'cola' || !deadline) return
    const t = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(t)
  }, [fase, deadline])

  // Al llegar a cero, intenta abrir el próximo chat automáticamente
  useEffect(() => {
    if (fase === 'cola' && deadline && now >= deadline) abrir(idx, items, false)
  }, [now, deadline, fase]) // eslint-disable-line react-hooks/exhaustive-deps

  const marcar = (i, estado) => setItems(prev => prev.map((it, j) => (j === i ? { ...it, estado } : it)))

  const programar = (ms) => {
    if (pausadoRef.current) { setRestantePausa(ms); setDeadline(null) }
    else { setDeadline(Date.now() + ms); setNow(Date.now()) }
  }

  const avanzar = (i, lista) => {
    const next = i + 1
    if (next >= lista.length) { setDeadline(null); setFase('fin'); return }
    setIdx(next)
    programar(esperaAleatoria(lo, hi) * 1000)
  }

  const registrar = (it) => {
    if (registrados.current.has(it.cliente.id)) return
    registrados.current.add(it.cliente.id)
    api.post('/whatsapp/envios', {
      client_id: it.cliente.id, template_id: plantilla?.id ?? null,
      telefono: it.phone, mensaje: it.mensaje, modo: 'masivo',
    }).catch(() => toast.error(`No se pudo registrar el envío a ${it.cliente.nombre}`))
  }

  function abrir(i, lista, manual) {
    const it = lista[i]
    if (!it || it.estado !== 'pendiente') return
    setDeadline(null)
    if (!abrirWhatsApp(it.phone, it.mensaje)) {
      setBloqueado(true)
      if (manual) toast.error('El navegador bloqueó la ventana. Habilitá las ventanas emergentes.')
      return
    }
    setBloqueado(false)
    marcar(i, 'enviado')
    registrar(it)
    avanzar(i, lista)
  }

  const iniciar = () => {
    if (!plantilla || cola.length === 0 || verificando || verifError) return
    const ok = window.confirm(
      `Se van a abrir ${cola.length} chats de WhatsApp, de a uno, con una espera aleatoria de ${lo} a ${hi} segundos entre cada uno.\n\n` +
      `Duración estimada: ~${formatDuracion(estimado)}.\n` +
      `En cada chat tenés que presionar "Enviar" en WhatsApp.\n\n¿Comenzar?`
    )
    if (!ok) return
    const lista = cola.map(v => ({ ...v, mensaje: renderMensaje(plantilla.mensaje, v.cliente), estado: 'pendiente' }))
    setItems(lista)
    setIdx(0)
    setFase('cola')
    abrir(0, lista, true) // el primero se abre con el click del usuario
  }

  const pausar = () => {
    pausadoRef.current = true
    setPausado(true)
    if (deadline) { setRestantePausa(Math.max(0, deadline - Date.now())); setDeadline(null) }
  }

  const reanudar = () => {
    pausadoRef.current = false
    setPausado(false)
    if (restantePausa !== null) { setDeadline(Date.now() + restantePausa); setNow(Date.now()); setRestantePausa(null) }
  }

  const saltar = () => {
    if (!items[idx] || items[idx].estado !== 'pendiente') return
    setBloqueado(false)
    marcar(idx, 'saltado')
    avanzar(idx, items)
  }

  const cancelar = () => { setDeadline(null); setRestantePausa(null); setFase('fin') }

  const cerrar = () => {
    if (fase === 'cola' && !window.confirm('¿Cancelar el envío masivo en curso?')) return
    setDeadline(null)
    cerrarFinal()
  }

  const procesados = items.filter(i => i.estado !== 'pendiente').length
  const abiertos = items.filter(i => i.estado === 'enviado').length
  const actual = items[idx]
  const restante = deadline ? deadline - now : restantePausa

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="card w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <WhatsAppIcon className="w-6 h-6" />
            <h2 className="text-lg font-bold">{titulo}</h2>
          </div>
          <button onClick={cerrar} className="text-[#AAAAAA] hover:text-[#111111] text-xl leading-none" aria-label="Cerrar">×</button>
        </div>

        {fase === 'config' && (
          <div className="space-y-4">
            <p className="text-sm text-[#444444]">
              <b>{validos.length}</b> cliente{validos.length !== 1 && 's'} con WhatsApp válido
              {omitidos.length > 0 && <> · <span className="text-amber-700">{omitidos.length} omitido{omitidos.length !== 1 && 's'} (teléfono inválido)</span></>}
            </p>
            <div>
              <label className="text-sm font-medium mb-1 block">Plantilla</label>
              <PlantillaSelector plantillas={plantillas} value={plantilla?.id} onChange={setPlantilla} />
            </div>
            {plantilla && verificando && <p className="text-xs text-[#444444]">Verificando quiénes ya recibieron este mensaje...</p>}
            {plantilla && verifError && (
              <p className="text-sm text-red-600 bg-red-50 rounded-xl px-3 py-2">
                {verifError}. <button onClick={() => setReintento(n => n + 1)} className="underline font-medium">Reintentar</button>
              </p>
            )}
            {plantilla && !verificando && !verifError && repetidos > 0 && (
              <div className="text-sm bg-amber-50 text-amber-800 rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                <span>
                  <b>{repetidos}</b> {repetidos === 1 ? 'ya recibió este mensaje' : 'ya recibieron este mensaje'}
                  {enviarIgual ? ' y se incluyen' : ' y se omiten'}.
                </span>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" className="rounded text-mimi-500 focus:ring-mimi-500"
                    checked={enviarIgual} onChange={e => setEnviarIgual(e.target.checked)} />
                  Enviarles igual
                </label>
              </div>
            )}
            {plantilla && cola[0] && (
              <div>
                <p className="text-xs text-[#444444] mb-1">Vista previa ({cola[0].cliente.nombre})</p>
                <div className="text-sm whitespace-pre-wrap bg-[#E7FFDB] border border-green-200 rounded-xl px-3 py-2">
                  {renderMensaje(plantilla.mensaje, cola[0].cliente)}
                </div>
              </div>
            )}
            <div>
              <label className="text-sm font-medium mb-1 block">Espera entre mensajes (segundos, al azar)</label>
              <div className="flex items-center gap-2">
                <input type="number" min="1" className="input-field w-24" value={minSeg} onChange={e => setMinSeg(e.target.value)} />
                <span className="text-sm text-[#444444]">a</span>
                <input type="number" min="1" className="input-field w-24" value={maxSeg} onChange={e => setMaxSeg(e.target.value)} />
                <span className="text-xs text-[#444444]">Duración estimada: ~{formatDuracion(estimado)}</span>
              </div>
              {lo < 20 && <p className="text-xs text-amber-700 mt-1">Esperas cortas aumentan el riesgo de que WhatsApp bloquee el número.</p>}
            </div>
            <ListaOmitidos omitidos={omitidos} />
            <div className="flex gap-2">
              <button onClick={iniciar} disabled={!plantilla || cola.length === 0 || verificando || !!verifError}
                className="flex-1 bg-[#25D366] hover:bg-[#1EBE5A] text-white font-semibold py-2 px-4 rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
                Iniciar envío ({cola.length})
              </button>
              <button onClick={cerrarFinal} className="btn-secondary flex-1">Cancelar</button>
            </div>
          </div>
        )}

        {fase !== 'config' && (
          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-sm mb-1">
                <span className="font-semibold">{procesados}/{items.length} procesados</span>
                <span className="text-[#444444]">{abiertos} abiertos</span>
              </div>
              <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                <div className="h-full bg-[#25D366] transition-all" style={{ width: `${items.length ? (procesados / items.length) * 100 : 0}%` }} />
              </div>
            </div>

            {fase === 'cola' && actual && (
              <div className="bg-mimi-50 rounded-xl p-3 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs text-[#444444]">Próximo ({idx + 1} de {items.length})</p>
                    <p className="font-semibold text-[#111111]">{actual.cliente.nombre} <span className="text-xs font-normal text-[#444444]">+{actual.phone}</span></p>
                  </div>
                  <div className="text-right">
                    {bloqueado
                      ? <p className="text-sm font-semibold text-amber-700">Presioná "Abrir ahora"</p>
                      : pausado
                        ? <p className="text-sm font-semibold text-[#444444]">En pausa {restante !== null && `(${fmtReloj(restante)})`}</p>
                        : restante !== null && <p className="text-2xl font-bold font-mono text-mimi-500">{fmtReloj(restante)}</p>}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button onClick={() => abrir(idx, items, true)}
                    className="inline-flex items-center gap-1.5 bg-[#25D366] hover:bg-[#1EBE5A] text-white font-semibold py-2 px-4 rounded-xl transition-colors">
                    <WhatsAppIcon className="w-4 h-4" color="#FFFFFF" /> Abrir ahora
                  </button>
                  {pausado
                    ? <button onClick={reanudar} className="btn-secondary">Reanudar</button>
                    : <button onClick={pausar} className="btn-secondary">Pausar</button>}
                  <button onClick={saltar} className="btn-secondary">Saltar</button>
                  <button onClick={cancelar} className="py-2 px-4 rounded-xl font-semibold border border-red-300 text-red-600 hover:bg-red-50">Cancelar</button>
                </div>
                <p className="text-xs text-[#444444]">
                  Si el chat no se abre solo al terminar la cuenta, usá "Abrir ahora" (algunos navegadores bloquean la apertura automática).
                </p>
              </div>
            )}

            {fase === 'fin' && (
              <div className="bg-green-50 text-green-800 rounded-xl p-3 text-sm">
                Envío finalizado: {abiertos} chat{abiertos !== 1 && 's'} abierto{abiertos !== 1 && 's'}, {items.filter(i => i.estado === 'saltado').length} saltado(s),
                {' '}{items.filter(i => i.estado === 'pendiente').length} sin procesar.
              </div>
            )}

            <div className="border border-[#E5E7EB] rounded-xl divide-y divide-[#E5E7EB] max-h-60 overflow-y-auto">
              {items.map((it, i) => (
                <div key={it.cliente.id} className={`flex items-center justify-between gap-2 px-3 py-2 text-sm ${fase === 'cola' && i === idx ? 'bg-mimi-50/60' : ''}`}>
                  <span className="truncate">{it.cliente.nombre}</span>
                  <span className="flex items-center gap-2 shrink-0">
                    {it.estado === 'enviado' && (
                      <button onClick={() => abrirWhatsApp(it.phone, it.mensaje)} className="text-xs text-mimi-500 hover:underline">Reabrir</button>
                    )}
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${ESTADO_BADGE[it.estado]}`}>{ESTADO_LABEL[it.estado]}</span>
                  </span>
                </div>
              ))}
            </div>
            <ListaOmitidos omitidos={omitidos} />
            {fase === 'fin' && <button onClick={cerrarFinal} className="btn-primary w-full">Cerrar</button>}
          </div>
        )}
      </div>
    </div>
  )
}

function ListaOmitidos({ omitidos }) {
  if (omitidos.length === 0) return null
  return (
    <details className="text-sm">
      <summary className="cursor-pointer text-amber-700 font-medium">Omitidos por teléfono inválido ({omitidos.length})</summary>
      <ul className="mt-2 space-y-0.5 max-h-32 overflow-y-auto text-xs text-[#444444]">
        {omitidos.map(c => <li key={c.id}>{c.nombre} — {c.whatsapp || 'sin número'}</li>)}
      </ul>
    </details>
  )
}
