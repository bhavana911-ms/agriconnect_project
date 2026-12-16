import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './context/AuthProvider'
import ProtectedRoute from './routes/ProtectedRoute'
import PublicOnlyRoute from './routes/PublicOnlyRoute'
import CustomerArea from './routes/CustomerArea'
import Welcome from './pages/Welcome'
import Login from './pages/Login'
import RegisterFarmer from './pages/RegisterFarmer'
import RegisterCustomer from './pages/RegisterCustomer'
import RegisterHub from './pages/RegisterHub'
import FarmerDashboard from './pages/farmer/FarmerDashboard'
import FarmerOrders from './pages/farmer/FarmerOrders'
import DeliverySummary from './pages/farmer/DeliverySummary'
import FarmerReviews from './pages/farmer/FarmerReviews'
import FarmerCampaigns from './pages/farmer/FarmerCampaigns'
import FarmerPayments from './pages/farmer/FarmerPayments'
import CustomerPayments from './pages/customer/CustomerPayments'
import HubRecords from './pages/hub/HubRecords'
import MyCrops from './pages/farmer/MyCrops'
import CropForm from './pages/farmer/CropForm'
import CustomerHome from './pages/customer/CustomerHome'
import CartPage from './pages/customer/CartPage'
import OrdersPage from './pages/customer/OrdersPage'
import HubDashboard from './pages/hub/HubDashboard'
import HubSettings from './pages/hub/HubSettings'
import NotFound from './pages/NotFound'

const farmer = (el) => <ProtectedRoute role="farmer">{el}</ProtectedRoute>
const customer = (el) => <ProtectedRoute role="customer">{el}</ProtectedRoute>
const hub = (el) => <ProtectedRoute role="hub">{el}</ProtectedRoute>

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<Welcome />} />

          <Route path="/login" element={<PublicOnlyRoute><Login /></PublicOnlyRoute>} />
          <Route path="/register" element={<Navigate to="/" replace />} />
          <Route path="/register/farmer" element={<PublicOnlyRoute><RegisterFarmer /></PublicOnlyRoute>} />
          <Route path="/register/customer" element={<PublicOnlyRoute><RegisterCustomer /></PublicOnlyRoute>} />
          <Route path="/register/hub" element={<PublicOnlyRoute><RegisterHub /></PublicOnlyRoute>} />

          <Route path="/farmer" element={farmer(<FarmerDashboard />)} />
          <Route path="/farmer/orders" element={farmer(<FarmerOrders />)} />
          <Route path="/farmer/delivery" element={farmer(<DeliverySummary />)} />
          <Route path="/farmer/reviews" element={farmer(<FarmerReviews />)} />
          <Route path="/farmer/campaigns" element={farmer(<FarmerCampaigns />)} />
          <Route path="/farmer/payments" element={farmer(<FarmerPayments />)} />
          <Route path="/farmer/crops" element={farmer(<MyCrops />)} />
          <Route path="/farmer/crops/new" element={farmer(<CropForm />)} />
          <Route path="/farmer/crops/:id/edit" element={farmer(<CropForm />)} />

          {/* All customer pages share one cart */}
          <Route element={customer(<CustomerArea />)}>
            <Route path="/shop" element={<CustomerHome />} />
            <Route path="/shop/cart" element={<CartPage />} />
            <Route path="/shop/orders" element={<OrdersPage />} />
            <Route path="/shop/payments" element={<CustomerPayments />} />
          </Route>

          <Route path="/hub" element={hub(<HubDashboard />)} />
          <Route path="/hub/records" element={hub(<HubRecords />)} />
          <Route path="/hub/settings" element={hub(<HubSettings />)} />

          <Route path="*" element={<NotFound />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}
