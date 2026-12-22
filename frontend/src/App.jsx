import { Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import PrivateRoute from './components/PrivateRoute'
import Login from './pages/Login'
import AdminLayout from './pages/admin/AdminLayout'
import AdminDashboard from './pages/admin/Dashboard'
import AdminLocals from './pages/admin/Locals'
import AdminUsers from './pages/admin/Users'
import AdminProducts from './pages/admin/Products'
import AdminCategories from './pages/admin/Categories'
import LocalLayout from './pages/local/LocalLayout'
import POS from './pages/local/POS'
import SalesHistory from './pages/local/SalesHistory'
import LocalProducts from './pages/local/LocalProducts'
import LocalReports from './pages/local/LocalReports'
import PedidoFabrica from './pages/local/PedidoFabrica'
import CierreCaja from './pages/local/CierreCaja'
import Gastos from './pages/local/Gastos'
import MermaProductos from './pages/local/MermaProductos'
import Canjes from './pages/local/Canjes'
import CajeroLayout from './pages/cajero/CajeroLayout'
import ACobrar from './pages/cajero/ACobrar'
import WhatsAppEnvios from './pages/WhatsAppEnvios'
import AdminFactoryOrders from './pages/admin/FactoryOrders'
import WholesaleClients from './pages/admin/WholesaleClients'
import WholesaleOrders from './pages/admin/WholesaleOrders'
import Fidelizacion from './pages/admin/Fidelizacion'
import Facturacion from './pages/admin/Facturacion'
import MisPuntos from './pages/MisPuntos'
import AdminCierresCaja from './pages/admin/CierresCaja'
import AdminPedidosPorCobrar from './pages/admin/PedidosPorCobrar'

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/admin" element={<PrivateRoute role="admin"><AdminLayout /></PrivateRoute>}>
          <Route index element={<AdminDashboard />} />
          <Route path="locales" element={<AdminLocals />} />
          <Route path="usuarios" element={<AdminUsers />} />
          <Route path="productos" element={<AdminProducts />} />
          <Route path="categorias" element={<AdminCategories />} />
          <Route path="pedidos-fabrica" element={<AdminFactoryOrders />} />
          <Route path="mayoristas" element={<WholesaleClients />} />
          <Route path="mayoristas/nuevo-pedido" element={<WholesaleOrders />} />
          <Route path="fidelizacion" element={<Fidelizacion />} />
          <Route path="facturacion" element={<Facturacion />} />
          <Route path="cierres-caja" element={<AdminCierresCaja />} />
          <Route path="pedidos-por-cobrar" element={<AdminPedidosPorCobrar />} />
        </Route>
        <Route path="/local" element={<PrivateRoute role="local"><LocalLayout /></PrivateRoute>}>
          <Route index element={<POS />} />
          <Route path="ventas" element={<SalesHistory />} />
          <Route path="productos" element={<LocalProducts />} />
          <Route path="reportes" element={<LocalReports />} />
          <Route path="cierre-caja" element={<CierreCaja />} />
          <Route path="gastos" element={<Gastos />} />
          <Route path="merma" element={<MermaProductos />} />
          <Route path="pedido-fabrica" element={<PedidoFabrica />} />
          <Route path="canjes" element={<Canjes />} />
          <Route path="whatsapp" element={<WhatsAppEnvios />} />
        </Route>
        <Route path="/cajero" element={<PrivateRoute role="cajero"><CajeroLayout /></PrivateRoute>}>
          <Route index element={<ACobrar />} />
          <Route path="pos" element={<POS />} />
          <Route path="cierre-caja" element={<CierreCaja />} />
          <Route path="whatsapp" element={<WhatsAppEnvios />} />
        </Route>
        <Route path="/mis-puntos" element={<MisPuntos />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </AuthProvider>
  )
}
