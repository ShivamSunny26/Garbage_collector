import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { api } from '../../api/client'
import { SimpleLayout } from '../../components/Layout'
import LoadingSpinner from '../../components/LoadingSpinner'
import { MapPin, Trash2, Navigation, CheckCircle2, XCircle, AlertCircle, Clock } from 'lucide-react'
import toast from 'react-hot-toast'

const statusCfg = {
  pending: { icon: AlertCircle, color: 'text-amber-600', bg: 'bg-amber-50' },
  accepted: { icon: Clock, color: 'text-blue-600', bg: 'bg-blue-50' },
  in_progress: { icon: Navigation, color: 'text-purple-600', bg: 'bg-purple-50' },
  completed: { icon: CheckCircle2, color: 'text-emerald-600', bg: 'bg-emerald-50' },
}

export default function CollectorRequests() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [requests, setRequests] = useState([])
  const [myAccepted, setMyAccepted] = useState([])
  const [loading, setLoading] = useState(true)

  const load = () => {
    setLoading(true)
    Promise.all([
      api.browseRequests().then(setRequests).catch(() => setRequests([])),
      api.getMyAcceptedRequests().then(setMyAccepted).catch(() => setMyAccepted([])),
    ]).finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  const handleAccept = async (id) => {
    try {
      const data = await api.acceptRequest(id)
      if (data.customer_name) {
        toast.success(`Request accepted! Customer: ${data.customer_name}`)
      } else {
        toast.success('Request accepted!')
      }
      load()
    } catch (err) { toast.error(err.message) }
  }

  const handleStart = async (id) => {
    try {
      await api.startRequest(id)
      toast.success('Request started')
      load()
    } catch (err) { toast.error(err.message) }
  }

  const handleComplete = async (id) => {
    try {
      await api.completeRequest(id)
      toast.success('Request completed!')
      load()
    } catch (err) { toast.error(err.message) }
  }

  const handleLogout = async () => { await logout(); navigate('/login') }

  const activeRequest = myAccepted.find(r => ['accepted', 'in_progress'].includes(r.status))
  const pendingRequests = requests.filter(r => !myAccepted.some(a => a.id === r.id && ['accepted', 'in_progress'].includes(a.status)))

  if (loading) return <SimpleLayout onLogout={handleLogout}><LoadingSpinner /></SimpleLayout>

  return (
    <SimpleLayout title="Nearby Requests" subtitle="Browse and accept collection requests" onLogout={handleLogout}>
      {activeRequest && (
        <div className="bg-blue-50 rounded-2xl border border-blue-200 p-6 mb-6">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center">
                <Navigation size={24} className="text-blue-600" />
              </div>
              <div>
                <h2 className="font-semibold text-blue-800">Active Request</h2>
                <p className="text-sm text-blue-600">{activeRequest.address}</p>
              </div>
            </div>
            <span className={`px-3 py-1 rounded-full text-xs font-medium ${statusCfg[activeRequest.status]?.bg} ${statusCfg[activeRequest.status]?.color}`}>
              {activeRequest.status}
            </span>
          </div>
          <div className="flex gap-2">
            {activeRequest.status === 'accepted' && (
              <button onClick={() => handleStart(activeRequest.id)} className="px-4 py-2 bg-purple-500 text-white rounded-xl text-sm font-medium hover:bg-purple-600 transition-all">
                Start Collection
              </button>
            )}
            {activeRequest.status === 'in_progress' && (
              <button onClick={() => handleComplete(activeRequest.id)} className="px-4 py-2 bg-emerald-500 text-white rounded-xl text-sm font-medium hover:bg-emerald-600 transition-all">
                Mark Complete
              </button>
            )}
          </div>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden mb-6">
        <div className="px-6 py-4 border-b border-gray-100">
          <h2 className="font-semibold text-gray-800">Pending Requests ({pendingRequests.length})</h2>
        </div>
        {pendingRequests.length === 0 ? (
          <div className="p-12 text-center">
            <MapPin size={48} className="mx-auto text-gray-300 mb-3" />
            <p className="text-gray-500">No pending requests nearby</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {pendingRequests.map(r => (
              <div key={r.id} className="px-6 py-4 flex items-center justify-between hover:bg-gray-50 transition-colors">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 bg-amber-50 rounded-xl flex items-center justify-center">
                    <AlertCircle size={20} className="text-amber-600" />
                  </div>
                  <div>
                    <p className="font-medium text-gray-800 text-sm">{r.address}</p>
                    <div className="flex items-center gap-3 text-xs text-gray-500">
                      <span className="flex items-center gap-1"><Trash2 size={12} />{r.waste_type}</span>
                      {r.distance_km != null && (
                        <span className="flex items-center gap-1"><Navigation size={12} />{r.distance_km} km</span>
                      )}
                      <span>{new Date(r.created_at).toLocaleTimeString()}</span>
                    </div>
                  </div>
                </div>
                <button onClick={() => handleAccept(r.id)}
                  className="px-4 py-2 bg-emerald-500 text-white rounded-xl text-sm font-medium hover:bg-emerald-600 transition-all whitespace-nowrap">
                  Accept
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {myAccepted.length > 0 && (
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-100">
            <h2 className="font-semibold text-gray-800">My Accepted Requests</h2>
          </div>
          <div className="divide-y divide-gray-100">
            {myAccepted.map(r => {
              const cfg = statusCfg[r.status] || statusCfg.accepted
              const Icon = cfg.icon
              return (
                <div key={r.id} className="px-6 py-4 flex items-center justify-between hover:bg-gray-50 transition-colors">
                  <div className="flex items-center gap-4">
                    <div className={`w-10 h-10 rounded-xl ${cfg.bg} flex items-center justify-center`}>
                      <Icon size={20} className={cfg.color} />
                    </div>
                    <div>
                      <p className="font-medium text-gray-800 text-sm">{r.address}</p>
                      <p className="text-xs text-gray-500">{r.waste_type} · {new Date(r.created_at).toLocaleString()}</p>
                    </div>
                  </div>
                  <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${cfg.bg} ${cfg.color}`}>
                    {r.status}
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
