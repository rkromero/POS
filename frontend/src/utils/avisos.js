// Avisos del navegador para el envío masivo: beep, título parpadeante y notificación.
// Nada de esto debe romper el flujo: cualquier error se ignora.

let audioCtx = null

/** Beep corto generado con WebAudio (sin archivos). */
export function beep({ freq = 880, ms = 180, volume = 0.15 } = {}) {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext
    if (!Ctx) return
    if (!audioCtx) audioCtx = new Ctx()
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {})
    const osc = audioCtx.createOscillator()
    const gain = audioCtx.createGain()
    osc.type = 'sine'
    osc.frequency.value = freq
    gain.gain.value = volume
    osc.connect(gain)
    gain.connect(audioCtx.destination)
    const t = audioCtx.currentTime
    gain.gain.setValueAtTime(volume, t)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000)
    osc.start(t)
    osc.stop(t + ms / 1000 + 0.02)
  } catch { /* sin audio */ }
}

/** Desbloquea el audio dentro de un click (los navegadores lo exigen). */
export function prepararAudio() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext
    if (!Ctx) return
    if (!audioCtx) audioCtx = new Ctx()
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {})
  } catch { /* sin audio */ }
}

/**
 * Hace parpadear document.title. stop() restaura el título original.
 * @returns {{ start: (texto: string) => void, stop: () => void }}
 */
export function crearParpadeoTitulo() {
  let timer = null
  let original = null
  const stop = () => {
    if (timer) clearInterval(timer)
    timer = null
    if (original !== null) document.title = original
    original = null
  }
  const start = (texto) => {
    stop()
    original = document.title
    let alterna = true
    document.title = texto
    timer = setInterval(() => {
      alterna = !alterna
      document.title = alterna ? texto : original
    }, 1000)
  }
  return { start, stop }
}

/** Pide permiso de notificaciones (llamar dentro de un click). Nunca falla. */
export function pedirPermisoNotificaciones() {
  try {
    if (!('Notification' in window) || Notification.permission !== 'default') return
    const p = Notification.requestPermission()
    if (p && typeof p.catch === 'function') p.catch(() => {})
  } catch { /* no soportado */ }
}

/** Muestra una notificación sólo si ya hay permiso. */
export function notificar(titulo, cuerpo) {
  try {
    if (!('Notification' in window) || Notification.permission !== 'granted') return
    const n = new Notification(titulo, { body: cuerpo, tag: 'whatsapp-envio', renotify: true })
    n.onclick = () => { window.focus(); n.close() }
  } catch { /* no soportado */ }
}
