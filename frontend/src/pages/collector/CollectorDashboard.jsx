import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { api } from '../../api/client'
import { SimpleLayout } from '../../components/Layout'
import LoadingSpinner from '../../components/LoadingSpinner'
import { Clock, MapPin, Trash2, CheckCircle2, XCircle, AlertCircle, CheckSquare, Package, Navigation } from 'lucide-react'
import toast from 'react-hot-toast'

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

export default function CollectorDashboard() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [pickups, setPickups] = useState([])
  const [loading, setLoading] = useState(true)
  const [completing, setCompleting] = useState(null)

  const loadPickups = () => {
    api.getCollectorPickups()
      .then(setPickups)
      .catch(() => setPickups([]))
      .finally(() => setLoading(false))
  }

  useEffect(() => { loadPickups() }, [])

  const handleComplete = async (id) => {
    setCompleting(id)
    try {
      await api.completePickup({ pickup_log_id: id })
      toast.success('Pickup marked as completed!')
      loadPickups()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setCompleting(null)
    }
  }

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  const scheduled = pickups.filter((p) => p.status === 'scheduled')
  const completed = pickups.filter((p) => p.status === 'completed')
  const missed = pickups.filter((p) => p.status === 'missed')

  if (loading) return <SimpleLayout onLogout={handleLogout}><LoadingSpinner /></SimpleLayout>

  return (
    <SimpleLayout
      title="Today's Pickups"
      subtitle={`${scheduled.length} pickup${scheduled.length !== 1 ? 's' : ''} remaining`}
      onLogout={handleLogout}
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        <div className="bg-amber-50 rounded-2xl border border-amber-200 p-5">
          <div className="flex items-center gap-3">
            <AlertCircle size={24} className="text-amber-600" />
            <div>
              <p className="text-2xl font-bold text-amber-800">{scheduled.length}</p>
              <p className="text-sm text-amber-600 font-medium">Scheduled</p>
            </div>
          </div>
        </div>
        <div className="bg-emerald-50 rounded-2xl border border-emerald-200 p-5">
          <div className="flex items-center gap-3">
            <CheckCircle2 size={24} className="text-emerald-600" />
            <div>
              <p className="text-2xl font-bold text-emerald-800">{completed.length}</p>
              <p className="text-sm text-emerald-600 font-medium">Completed</p>
            </div>
          </div>
        </div>
        <div className="bg-red-50 rounded-2xl border border-red-200 p-5">
          <div className="flex items-center gap-3">
            <XCircle size={24} className="text-red-600" />
            <div>
              <p className="text-2xl font-bold text-red-800">{missed.length}</p>
              <p className="text-sm text-red-600 font-medium">Missed</p>
            </div>
          </div>
        </div>
      </div>

      <button onClick={() => navigate('/collector/requests')}
        className="w-full bg-white rounded-2xl border border-gray-200 p-5 shadow-sm hover:shadow-md hover:border-emerald-300 transition-all mb-6 flex items-center gap-4">
        <div className="w-12 h-12 bg-emerald-50 rounded-xl flex items-center justify-center">
          <Navigation size={24} className="text-emerald-600" />
        </div>
        <div className="text-left">
          <p className="font-semibold text-gray-800">Browse Nearby Requests</p>
          <p className="text-sm text-gray-500">Accept on-demand collection requests from citizens</p>
        </div>
      </button>

      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
          <h2 className="font-semibold text-gray-800">Pickup List</h2>
          <span className="text-xs text-gray-500">{pickups.length} total</span>
        </div>
        {pickups.length === 0 ? (
          <div className="p-12 text-center">
            <Package size={48} className="mx-auto text-gray-300 mb-3" />
            <p className="text-gray-500">No pickups scheduled for today</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {pickups.map((p) => {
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
                  <div className="flex items-center gap-3">
                    <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${cfg.bg} ${cfg.color}`}>
                      {cfg.label}
                    </span>
                    {p.status === 'scheduled' && (
                      <button
                        onClick={() => handleComplete(p.id)}
                        disabled={completing === p.id}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-500 hover:bg-emerald-600 disabled:bg-emerald-300 text-white text-sm font-medium rounded-xl transition-all"
                      >
                        <CheckSquare size={16} />
                        {completing === p.id ? '...' : 'Complete'}
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </SimpleLayout>
  )
}
