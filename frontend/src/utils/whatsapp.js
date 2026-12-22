// Utilidades para enviar mensajes de WhatsApp (click-to-chat).
// Módulo ESM sin dependencias: lo usan el frontend y los tests de node.

export const WA_MODE_KEY = 'wa_open_mode'
export const WA_WINDOW_NAME = 'whatsapp_envio'

export const VARIABLES_MENSAJE = [
  { key: 'nombre', label: 'Nombre completo' },
  { key: 'primer_nombre', label: 'Primer nombre' },
  { key: 'puntos', label: 'Puntos vigentes' },
  { key: 'nivel', label: 'Nivel' },
]

// Quita el prefijo móvil "15" que va después del código de área
// (2, 3 o 4 dígitos). Sólo aplica cuando el número tiene 12 dígitos.
function quitarPrefijo15(d) {
  if (d.length !== 12) return d
  // El único código de área de 2 dígitos es 11 (AMBA)
  if (d.startsWith('11') && d.slice(2, 4) === '15') return d.slice(0, 2) + d.slice(4)
  for (const len of [3, 4]) {
    if (d.slice(len, len + 2) === '15') return d.slice(0, len) + d.slice(len + 2)
  }
  return d
}

/**
 * Normaliza un teléfono argentino al formato internacional de WhatsApp.
 * @param {string|number|null|undefined} raw - número en cualquier formato
 * @returns {string|null} '549' + 10 dígitos, o null si no es válido
 */
export function normalizarTelefonoAR(raw) {
  if (raw === null || raw === undefined) return null
  let d = String(raw).replace(/\D/g, '')
  if (!d) return null
  if (d.startsWith('00')) d = d.slice(2)
  if (d.startsWith('54') && d.length > 10) d = d.slice(2)
  if (d.startsWith('9') && d.length >= 11) d = d.slice(1)
  if (d.startsWith('0')) d = d.slice(1)
  d = quitarPrefijo15(d)
  if (!/^\d{10}$/.test(d)) return null
  // Los códigos de área argentinos empiezan con 1, 2 o 3
  if (!/^[123]/.test(d)) return null
  return '549' + d
}

/**
 * Reemplaza las variables {nombre}, {primer_nombre}, {puntos} y {nivel}.
 * Las variables desconocidas se dejan tal cual.
 */
export function renderMensaje(texto, cliente = {}) {
  if (!texto) return ''
  const c = cliente || {}
  const nombre = String(c.nombre || '').trim()
  const valores = {
    nombre,
    primer_nombre: nombre.split(/\s+/)[0] || '',
    puntos: (parseInt(c.puntos_vigentes, 10) || 0).toLocaleString('es-AR'),
    nivel: c.nivel || '',
  }
  return String(texto).replace(/\{(\w+)\}/g, (match, key) =>
    Object.prototype.hasOwnProperty.call(valores, key) ? valores[key] : match
  )
}

/** Segundos aleatorios (enteros) entre min y max, ambos incluidos. */
export function esperaAleatoria(min, max, rnd = Math.random) {
  const lo = Math.max(0, Math.floor(Math.min(min, max)))
  const hi = Math.max(0, Math.floor(Math.max(min, max)))
  return lo + Math.floor(rnd() * (hi - lo + 1))
}

/** Formatea segundos como "1 h 05 min", "12 min" o "45 s". */
export function formatDuracion(seg) {
  const s = Math.max(0, Math.round(seg))
  if (s < 60) return `${s} s`
  const min = Math.round(s / 60)
  if (min < 60) return `${min} min`
  return `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')} min`
}

/** "Hoy", "Ayer", "Hace N días" (hasta 30) o la fecha dd/mm/aa. */
export function tiempoRelativo(fecha, ahora = new Date()) {
  if (!fecha) return null
  const d = fecha instanceof Date ? fecha : new Date(fecha)
  if (Number.isNaN(d.getTime())) return null
  const inicioDia = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  const dias = Math.round((inicioDia(ahora) - inicioDia(d)) / 86400000)
  if (dias <= 0) return 'Hoy'
  if (dias === 1) return 'Ayer'
  if (dias <= 30) return `Hace ${dias} días`
  return d.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: '2-digit' })
}

/** Arma el link para abrir el chat con el mensaje escrito. */
export function buildWhatsAppLink(phone, text, mode = 'app') {
  const msg = encodeURIComponent(text || '')
  if (mode === 'web') return `https://wa.me/${phone}?text=${msg}`
  return `whatsapp://send?phone=${phone}&text=${msg}`
}

export function esMobile() {
  if (typeof navigator === 'undefined') return false
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '')
}

export function getModoApertura() {
  try {
    const v = typeof localStorage !== 'undefined' ? localStorage.getItem(WA_MODE_KEY) : null
    return v === 'web' ? 'web' : 'app'
  } catch {
    return 'app'
  }
}

export function setModoApertura(mode) {
  try { localStorage.setItem(WA_MODE_KEY, mode === 'web' ? 'web' : 'app') } catch { /* sin storage */ }
}

/**
 * Abre WhatsApp con el chat del número y el mensaje ya escrito.
 * En celulares usa siempre wa.me; en escritorio respeta la preferencia guardada.
 * @returns {boolean} false si el navegador bloqueó la ventana (modo web)
 */
export function abrirWhatsApp(phone, text) {
  if (esMobile()) {
    window.location.assign(buildWhatsAppLink(phone, text, 'web'))
    return true
  }
  const mode = getModoApertura()
  const url = buildWhatsAppLink(phone, text, mode)
  if (mode === 'web') {
    const w = window.open(url, WA_WINDOW_NAME)
    return !!w
  }
  // Protocolo whatsapp:// — un anchor oculto evita que la página navegue
  const a = document.createElement('a')
  a.href = url
  a.style.display = 'none'
  document.body.appendChild(a)
  a.click()
  a.remove()
  return true
}
