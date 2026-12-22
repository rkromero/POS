// Helpers y estilos compartidos por las pantallas de Fidelización
export const fmt = (v) => `$${parseFloat(v || 0).toLocaleString('es-AR', { minimumFractionDigits: 2 })}`
export const fmtPts = (v) => parseInt(v || 0).toLocaleString('es-AR')
export const parseTS = (v) => v ? new Date(String(v).replace(' ', 'T').replace(/(\+\d{2})$/, '$1:00')) : new Date('invalid')

export const NIVEL_BADGE = { Bronce: 'bg-amber-100 text-amber-700', Plata: 'bg-slate-100 text-slate-600', Oro: 'bg-yellow-100 text-yellow-600' }
export const TIPO_BADGE = { acumulacion: 'bg-green-100 text-green-700', canje: 'bg-blue-100 text-blue-700', ajuste_manual: 'bg-purple-100 text-purple-700', anulacion: 'bg-red-100 text-red-700', vencimiento: 'bg-gray-100 text-gray-500' }
export const TIPO_LABEL = { acumulacion: 'Acumulación', canje: 'Canje', ajuste_manual: 'Ajuste manual', anulacion: 'Anulación', vencimiento: 'Vencimiento' }
