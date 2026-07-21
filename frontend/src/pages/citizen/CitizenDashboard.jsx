import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { api } from '../../api/client'
import { SimpleLayout } from '../../components/Layout'
import LoadingSpinner from '../../components/LoadingSpinner'
import { CalendarDays, Clock, MapPin, Bell, BellOff, Trash2, CheckCircle2, XCircle, AlertCircle, Send, CreditCard } from 'lucide-react'

const statusConfig = {
  completed: { icon: CheckCircle2, color: 'text-emerald-600', bg: 'bg-emerald-50', label: 'Completed' },
  missed: { icon: XCircle, color: 'text-red-600', bg: 'bg-red-50', label: 'Missed' },
  scheduled: { icon: AlertCircle, color: 'text-amber-600', bg: 'bg-amber-50', label: 'Scheduled' },
}

function WasteIcon({ type }) {
  const colors = {
    wet: 'bg-lime-100 text-lime-700',
    dry: 'bg-blue-100 text-blue-700',
    recyclable: 'bg-purple-100 text-purple-700',
  }
  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${colors[type] || 'bg-gray-100 text-gray-700'}`}>
      <Trash2 size={12} />
      {type}
    </span>
  )
}

export default function CitizenDashboard() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [pickups, setPickups] = useState([])
  const [remindersOn, setRemindersOn] = useState(true)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([
      api.getCitizenPickups().then(setPickups).catch(() => {}),
      api.getReminderPrefs().then((d) => setRemindersOn(d.reminders_enabled !== false)).catch(() => {}),
    ]).finally(() => setLoading(false))
  }, [])

  const toggleReminders = async () => {
    const newVal = !remindersOn
    await api.updateReminderPrefs({ reminders_enabled: newVal })
    setRemindersOn(newVal)
  }

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  const today = new Date().toISOString().split('T')[0]
  const upcoming = pickups.filter((p) => p.date >= today)
  const past = pickups.filter((p) => p.date < today)

  if (loading) return <SimpleLayout onLogout={handleLogout}><LoadingSpinner /></SimpleLayout>

  return (
    <SimpleLayout
      title="My Pickup Schedule"
      subtitle="View your upcoming waste collection schedule"
      onLogout={handleLogout}
    >
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
        <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 bg-emerald-50 rounded-xl flex items-center justify-center">
              <MapPin size={20} className="text-emerald-600" />
            </div>
            <div>
              <p className="text-xs text-gray-500 font-medium uppercase tracking-wide">Your Zone</p>
              <p className="font-semibold text-gray-800">{user?.zone_id || 'Not assigned'}</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 bg-emerald-50 rounded-xl flex items-center justify-center">
              <CalendarDays size={20} className="text-emerald-600" />
            </div>
            <div>
              <p className="text-xs text-gray-500 font-medium uppercase tracking-wide">Upcoming Pickups</p>
              <p className="font-semibold text-gray-800">{upcoming.length}</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 ${remindersOn ? 'bg-emerald-50' : 'bg-gray-100'} rounded-xl flex items-center justify-center`}>
                {remindersOn ? <Bell size={20} className="text-emerald-600" /> : <BellOff size={20} className="text-gray-400" />}
              </div>
              <div>
                <p className="text-xs text-gray-500 font-medium uppercase tracking-wide">Reminders</p>
                <p className="font-semibold text-gray-800">{remindersOn ? 'Enabled' : 'Disabled'}</p>
              </div>
            </div>
            <button
              onClick={toggleReminders}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-all ${remindersOn ? 'bg-emerald-500' : 'bg-gray-300'}`}
            >
              <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-all ${remindersOn ? 'translate-x-6' : 'translate-x-1'}`} />
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
        <button onClick={() => navigate('/citizen/request')}
          className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm hover:shadow-md hover:border-emerald-300 transition-all flex items-center gap-4">
          <div className="w-12 h-12 bg-emerald-50 rounded-xl flex items-center justify-center">
            <Send size={24} className="text-emerald-600" />
          </div>
          <div className="text-left">
            <p className="font-semibold text-gray-800">Request Collection</p>
            <p className="text-sm text-gray-500">Raise a hand for pickup now</p>
          </div>
        </button>
        <button onClick={() => navigate('/citizen/subscription')}
          className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm hover:shadow-md hover:border-emerald-300 transition-all flex items-center gap-4">
          <div className="w-12 h-12 bg-purple-50 rounded-xl flex items-center justify-center">
            <CreditCard size={24} className="text-purple-600" />
          </div>
          <div className="text-left">
            <p className="font-semibold text-gray-800">Subscription</p>
            <p className="text-sm text-gray-500">View or upgrade your plan</p>
          </div>
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100">
          <h2 className="font-semibold text-gray-800">Upcoming Pickups</h2>
        </div>
        {upcoming.length === 0 ? (
          <div className="p-12 text-center">
            <CalendarDays size={48} className="mx-auto text-gray-300 mb-3" />
            <p className="text-gray-500">No upcoming pickups scheduled</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {upcoming.map((p) => {
              const cfg = statusConfig[p.status] || statusConfig.scheduled
              const StatusIcon = cfg.icon
              return (
                <div key={p.id} className="px-6 py-4 flex items-center justify-between hover:bg-gray-50 transition-colors">
                  <div className="flex items-center gap-4">
                    <div className={`w-10 h-10 rounded-xl ${cfg.bg} flex items-center justify-center`}>
                      <StatusIcon size={20} className={cfg.color} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className="font-medium text-gray-800">{new Date(p.date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}</span>
                        <WasteIcon type={p.waste_type} />
                      </div>
                      <div className="flex items-center gap-1 text-sm text-gray-500">
                        <Clock size={14} />
                        <span>{p.time_window_start} – {p.time_window_end}</span>
                      </div>
                    </div>
                  </div>
                  <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${cfg.bg} ${cfg.color}`}>
                    {cfg.label}
                  </span>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {past.length > 0 && (
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden mt-6">
          <div className="px-6 py-4 border-b border-gray-100">
            <h2 className="font-semibold text-gray-800">Past Pickups</h2>
          </div>
          <div className="divide-y divide-gray-100">
            {past.map((p) => {
              const cfg = statusConfig[p.status] || statusConfig.scheduled
              const StatusIcon = cfg.icon
              return (
                <div key={p.id} className="px-6 py-4 flex items-center justify-between hover:bg-gray-50 transition-colors">
                  <div className="flex items-center gap-4">
                    <div className={`w-10 h-10 rounded-xl ${cfg.bg} flex items-center justify-center`}>
                      <StatusIcon size={20} className={cfg.color} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className="font-medium text-gray-800">{new Date(p.date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}</span>
                        <WasteIcon type={p.waste_type} />
                      </div>
                      <div className="flex items-center gap-1 text-sm text-gray-500">
                        <Clock size={14} />
                        <span>{p.time_window_start} – {p.time_window_end}</span>
                      </div>
                    </div>
                  </div>
                  <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${cfg.bg} ${cfg.color}`}>
                    {cfg.label}
                  </span>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </SimpleLayout>
  )
}
