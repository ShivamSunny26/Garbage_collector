import { Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import ProtectedRoute from './components/ProtectedRoute'
import LoadingSpinner from './components/LoadingSpinner'

import LoginPage from './pages/auth/LoginPage'
import RegisterPage from './pages/auth/RegisterPage'
import CitizenDashboard from './pages/citizen/CitizenDashboard'
import CitizenRequest from './pages/citizen/CitizenRequest'
import SubscriptionPage from './pages/citizen/SubscriptionPage'
import CollectorDashboard from './pages/collector/CollectorDashboard'
import CollectorRequests from './pages/collector/CollectorRequests'
import AdminDashboard from './pages/admin/AdminDashboard'
import AdminUsers from './pages/admin/AdminUsers'
import AdminZones from './pages/admin/AdminZones'
import AdminSchedules from './pages/admin/AdminSchedules'
import AdminPlans from './pages/admin/AdminPlans'
import AdminRequests from './pages/admin/AdminRequests'
import AdminAnalytics from './pages/admin/AdminAnalytics'

function DashboardRedirect() {
  const { user, loading } = useAuth()
  if (loading) return <LoadingSpinner />
  if (!user) return <Navigate to="/login" replace />
  if (user.role === 'admin') return <Navigate to="/admin" replace />
  if (user.role === 'collector') return <Navigate to="/collector" replace />
  return <Navigate to="/citizen" replace />
}

function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        <Route path="/citizen" element={<ProtectedRoute role="citizen"><CitizenDashboard /></ProtectedRoute>} />
        <Route path="/citizen/request" element={<ProtectedRoute role="citizen"><CitizenRequest /></ProtectedRoute>} />
        <Route path="/citizen/subscription" element={<ProtectedRoute role="citizen"><SubscriptionPage /></ProtectedRoute>} />

        <Route path="/collector" element={<ProtectedRoute role="collector"><CollectorDashboard /></ProtectedRoute>} />
        <Route path="/collector/requests" element={<ProtectedRoute role="collector"><CollectorRequests /></ProtectedRoute>} />

        <Route path="/admin" element={<ProtectedRoute role="admin"><AdminDashboard /></ProtectedRoute>} />
        <Route path="/admin/users" element={<ProtectedRoute role="admin"><AdminUsers /></ProtectedRoute>} />
        <Route path="/admin/zones" element={<ProtectedRoute role="admin"><AdminZones /></ProtectedRoute>} />
        <Route path="/admin/schedules" element={<ProtectedRoute role="admin"><AdminSchedules /></ProtectedRoute>} />
        <Route path="/admin/plans" element={<ProtectedRoute role="admin"><AdminPlans /></ProtectedRoute>} />
        <Route path="/admin/requests" element={<ProtectedRoute role="admin"><AdminRequests /></ProtectedRoute>} />
        <Route path="/admin/analytics" element={<ProtectedRoute role="admin"><AdminAnalytics /></ProtectedRoute>} />

        <Route path="/" element={<DashboardRedirect />} />
      </Routes>
    </AuthProvider>
  )
}

export default App
