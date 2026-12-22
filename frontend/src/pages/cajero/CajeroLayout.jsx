import { Outlet, useLocation } from 'react-router-dom'
import Sidebar from '../../components/Sidebar'
import { useAuth } from '../../context/AuthContext'

const cajeroLinks = [
  { to: '/cajero', icon: '💰', label: 'A cobrar' },
  { to: '/cajero/pos', icon: '🛒', label: 'POS' },
  { to: '/cajero/cierre-caja', icon: '🔒', label: 'Cierre de Caja' },
]

export default function CajeroLayout() {
  const { pathname } = useLocation()
  const { user } = useAuth()
  // El ítem de WhatsApp sólo aparece si el admin habilitó a este usuario
  const links = user?.puede_whatsapp
    ? [...cajeroLinks, { to: '/cajero/whatsapp', icon: '💬', label: 'WhatsApp' }]
    : cajeroLinks
  // El POS ocupa todo el alto disponible (en mobile descuenta la barra superior del menú)
  const isPOS = pathname.startsWith('/cajero/pos')

  return (
    <div className="flex min-h-screen bg-gray-50">
      <Sidebar links={links} />
      <main
        className={
          isPOS
            ? 'flex-1 min-w-0 h-[100dvh] overflow-hidden px-2 pb-2 pt-16 sm:px-3 sm:pb-3 md:pt-3'
            : 'flex-1 min-w-0 overflow-auto px-4 sm:px-6 pb-6 pt-[4.5rem] md:pt-6'
        }
      >
        <Outlet />
      </main>
    </div>
  )
}
