import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../../api/client'
import { AdminLayout } from '../../components/Layout'
import LoadingSpinner from '../../components/LoadingSpinner'
import { MapPin, Calendar, BarChart3, Users, TrendingUp, Activity, CreditCard, ListTodo, UserCheck, UserX } from 'lucide-react'

export default function AdminDashboard() {
  const navigate = useNavigate()
  const [zones, setZones] = useState([])
  const [schedules, setSchedules] = useState([])
  const [rates, setRates] = useState([])
  const [users, setUsers] = useState([])
  const [reqStats, setReqStats] = useState({ total: 0, pending: 0, active: 0, completed: 0 })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const end = new Date()
    const start = new Date()
    start.setDate(start.getDate() - 30)
    const fmt = (d) => d.toISOString().split('T')[0]

    Promise.all([
      api.getZones().then(setZones).catch(() => {}),
      api.getSchedules().then(setSchedules).catch(() => {}),
      api.getCompletionRates({ start_date: fmt(start), end_date: fmt(end) }).then(setRates).catch(() => {}),
      api.getUsers().then(setUsers).catch(() => {}),
      api.getRequestStats().then(setReqStats).catch(() => {}),
    ]).finally(() => setLoading(false))
  }, [])

  const avgRate = rates.length > 0 ? (rates.reduce((s, r) => s + r.rate, 0) / rates.length) : 0
  const totalPickups = rates.reduce((s, r) => s + r.total, 0)
  const activeUsers = users.filter(u => u.is_active).length
  const suspendedUsers = users.filter(u => !u.is_active).length

  const cards = [
    { label: 'Users', value: users.length, sub: `${activeUsers} active · ${suspendedUsers} suspended`, icon: Users, color: 'bg-indigo-50 text-indigo-600', onClick: () => navigate('/admin/users') },
    { label: 'Zones', value: zones.length, icon: MapPin, color: 'bg-blue-50 text-blue-600', onClick: () => navigate('/admin/zones') },
    { label: 'Schedules', value: schedules.length, icon: Calendar, color: 'bg-purple-50 text-purple-600', onClick: () => navigate('/admin/schedules') },
    { label: 'Pickups (30d)', value: totalPickups, icon: Activity, color: 'bg-amber-50 text-amber-600' },
    { label: 'Avg. Rate', value: `${avgRate.toFixed(0)}%`, icon: TrendingUp, color: avgRate >= 80 ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-600' },
    { label: 'Pending Req.', value: reqStats.pending, icon: ListTodo, color: 'bg-amber-50 text-amber-600', onClick: () => navigate('/admin/requests') },
    { label: 'Active Req.', value: reqStats.active, icon: Activity, color: 'bg-blue-50 text-blue-600', onClick: () => navigate('/admin/requests') },
    { label: 'Completed Req.', value: reqStats.completed, icon: UserCheck, color: 'bg-emerald-50 text-emerald-600', onClick: () => navigate('/admin/requests') },
  ]

  if (loading) return <AdminLayout><LoadingSpinner /></AdminLayout>

  return (
    <AdminLayout>
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-800 mb-1">Dashboard Overview</h1>
        <p className="text-gray-500">Monitor everything — users, zones, pickups, and service requests</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
        {cards.map((card) => (
          <div
            key={card.label}
            onClick={card.onClick}
            className={`bg-white rounded-2xl border border-gray-200 p-6 shadow-sm hover:shadow-md transition-all ${card.onClick ? 'cursor-pointer' : ''}`}
          >
            <div className="flex items-center justify-between mb-3">
              <div className={`w-12 h-12 rounded-xl ${card.color} flex items-center justify-center`}>
                <card.icon size={24} />
              </div>
            </div>
            <p className="text-3xl font-bold text-gray-800">{card.value}</p>
            <p className="text-sm text-gray-500 mt-1">{card.label}</p>
            {card.sub && <p className="text-xs text-gray-400">{card.sub}</p>}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
            <h2 className="font-semibold text-gray-800">Quick Actions</h2>
          </div>
          <div className="p-6 space-y-3">
            <button onClick={() => navigate('/admin/users')} className="w-full flex items-center gap-4 px-4 py-3 bg-gray-50 hover:bg-emerald-50 rounded-xl transition-all text-left">
              <Users size={20} className="text-emerald-600" />
              <div>
                <p className="font-medium text-gray-800 text-sm">Manage Users</p>
                <p className="text-xs text-gray-500">View, suspend, or delete accounts</p>
              </div>
            </button>
            <button onClick={() => navigate('/admin/zones')} className="w-full flex items-center gap-4 px-4 py-3 bg-gray-50 hover:bg-emerald-50 rounded-xl transition-all text-left">
              <MapPin size={20} className="text-emerald-600" />
              <div>
                <p className="font-medium text-gray-800 text-sm">Manage Zones</p>
                <p className="text-xs text-gray-500">Add, activate, or deactivate zones</p>
              </div>
            </button>
            <button onClick={() => navigate('/admin/plans')} className="w-full flex items-center gap-4 px-4 py-3 bg-gray-50 hover:bg-emerald-50 rounded-xl transition-all text-left">
              <CreditCard size={20} className="text-emerald-600" />
              <div>
                <p className="font-medium text-gray-800 text-sm">Subscription Plans</p>
                <p className="text-xs text-gray-500">Manage pricing and plans</p>
              </div>
            </button>
            <button onClick={() => navigate('/admin/schedules')} className="w-full flex items-center gap-4 px-4 py-3 bg-gray-50 hover:bg-emerald-50 rounded-xl transition-all text-left">
              <Calendar size={20} className="text-emerald-600" />
              <div>
                <p className="font-medium text-gray-800 text-sm">Manage Schedules</p>
                <p className="text-xs text-gray-500">Configure pickup schedules per zone</p>
              </div>
            </button>
            <button onClick={() => navigate('/admin/analytics')} className="w-full flex items-center gap-4 px-4 py-3 bg-gray-50 hover:bg-emerald-50 rounded-xl transition-all text-left">
              <BarChart3 size={20} className="text-emerald-600" />
              <div>
                <p className="font-medium text-gray-800 text-sm">View Analytics</p>
                <p className="text-xs text-gray-500">Completion rates and performance data</p>
              </div>
            </button>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-100">
            <h2 className="font-semibold text-gray-800">Zone Performance</h2>
          </div>
          <div className="p-6">
            {rates.length === 0 ? (
              <p className="text-gray-500 text-sm text-center py-8">No data available yet</p>
            ) : (
              <div className="space-y-4">
                {rates.slice(0, 5).map((r) => (
                  <div key={r.zone_id}>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="font-medium text-gray-700">{r.zone_name}</span>
                      <span className="text-gray-500">{r.rate}%</span>
                    </div>
                    <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${r.rate >= 80 ? 'bg-emerald-500' : r.rate >= 50 ? 'bg-amber-500' : 'bg-red-500'}`}
                        style={{ width: `${r.rate}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </AdminLayout>
  )
}
