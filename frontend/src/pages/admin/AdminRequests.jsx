import { useState, useEffect } from 'react'
import { api } from '../../api/client'
import { AdminLayout } from '../../components/Layout'
import LoadingSpinner from '../../components/LoadingSpinner'
import { ListTodo, Clock, MapPin, Trash2, CheckCircle2, XCircle, AlertCircle } from 'lucide-react'

const statusCfg = {
  pending: { icon: AlertCircle, color: 'text-amber-600', bg: 'bg-amber-50' },
  accepted: { icon: Clock, color: 'text-blue-600', bg: 'bg-blue-50' },
  in_progress: { icon: Clock, color: 'text-purple-600', bg: 'bg-purple-50' },
  completed: { icon: CheckCircle2, color: 'text-emerald-600', bg: 'bg-emerald-50' },
  cancelled: { icon: XCircle, color: 'text-gray-600', bg: 'bg-gray-50' },
  expired: { icon: XCircle, color: 'text-red-600', bg: 'bg-red-50' },
}

export default function AdminRequests() {
  const [myRequests, setMyRequests] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.getMyRequests().then(setMyRequests).catch(() => {}).finally(() => setLoading(false))
  }, [])

  if (loading) return <AdminLayout><LoadingSpinner /></AdminLayout>

  return (
    <AdminLayout>
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-800 mb-1">Service Requests</h1>
        <p className="text-gray-500">Monitor all on-demand collection requests</p>
      </div>

      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
          <h2 className="font-semibold text-gray-800">All Requests</h2>
          <span className="text-xs text-gray-500">{myRequests.length} total</span>
        </div>
        {myRequests.length === 0 ? (
          <div className="p-12 text-center">
            <ListTodo size={48} className="mx-auto text-gray-300 mb-3" />
            <p className="text-gray-500">No service requests yet</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {myRequests.map(r => {
              const cfg = statusCfg[r.status] || statusCfg.pending
              const Icon = cfg.icon
              return (
                <div key={r.id} className="px-6 py-4 flex items-center justify-between hover:bg-gray-50 transition-colors">
                  <div className="flex items-center gap-4">
                    <div className={`w-10 h-10 rounded-xl ${cfg.bg} flex items-center justify-center`}>
                      <Icon size={20} className={cfg.color} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className="font-medium text-gray-800 text-sm">{r.address}</span>
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${cfg.bg} ${cfg.color}`}>
                          {r.status}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-gray-500">
                        <span className="flex items-center gap-1"><Trash2 size={12} />{r.waste_type}</span>
                        <span className="flex items-center gap-1"><MapPin size={12} />{r.latitude.toFixed(4)}, {r.longitude.toFixed(4)}</span>
                        <span>{new Date(r.created_at).toLocaleString()}</span>
                      </div>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </AdminLayout>
  )
}
