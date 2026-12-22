import { useAuth } from '../context/AuthContext'
import Clientes from './admin/FidelizacionClientes'
import ModoAperturaSelector from '../components/whatsapp/ModoAperturaSelector'
import WhatsAppIcon from '../components/whatsapp/WhatsAppIcon'

// Envío de WhatsApp para cajero / local habilitados por el admin.
// Las plantillas son sólo para elegir: las carga el administrador.
export default function WhatsAppEnvios() {
  const { user } = useAuth()
  const habilitado = user?.role === 'admin' || user?.puede_whatsapp === true

  return (
    <div className="space-y-5">
      <h1 className="flex items-center gap-2 text-xl sm:text-2xl font-bold text-[#111111]">
        <WhatsAppIcon className="w-7 h-7" /> WhatsApp
      </h1>
      {habilitado ? (
        <>
          <ModoAperturaSelector />
          <Clientes soloEnvio />
        </>
      ) : (
        <p className="card text-sm text-[#444444]">
          No tenés permiso para enviar mensajes de WhatsApp. Pedíselo al administrador.
        </p>
      )}
    </div>
  )
}
