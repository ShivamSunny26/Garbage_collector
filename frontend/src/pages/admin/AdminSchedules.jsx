import { useState, useEffect } from 'react'
import { api } from '../../api/client'
import { AdminLayout } from '../../components/Layout'
import LoadingSpinner from '../../components/LoadingSpinner'
import { Calendar, Plus, Trash2, Clock, MapPin } from 'lucide-react'
import toast from 'react-hot-toast'

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const WASTE_TYPES = ['wet', 'dry', 'recyclable']

export default function AdminSchedules() {
  const [schedules, setSchedules] = useState([])
  const [zones, setZones] = useState([])
  const [form, setForm] = useState({ zone_id: '', waste_type: 'wet', day_of_week: 0, time_window_start: '08:00', time_window_end: '10:00' })
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)

  const load = () => {
    Promise.all([
      api.getSchedules().then(setSchedules).catch(() => {}),
      api.getZones().then(setZones).catch(() => {}),
    ]).finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  const handleCreate = async (e) => {
    e.preventDefault()
    if (!form.zone_id) {
      toast.error('Please select a zone')
      return
    }
    setSubmitting(true)
    try {
      await api.createSchedule(form)
      toast.success('Schedule created')
      load()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = async (id) => {
    if (!confirm('Delete this schedule?')) return
    try {
      await api.deleteSchedule(id)
      toast.success('Schedule deleted')
      load()
    } catch (err) {
      toast.error(err.message)
    }
  }

  const getZoneName = (id) => zones.find((z) => z.id === id)?.name || 'Unknown'

  if (loading) return <AdminLayout><LoadingSpinner /></AdminLayout>

  return (
    <AdminLayout>
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-800 mb-1">Pickup Schedules</h1>
        <p className="text-gray-500">Configure recurring pickup schedules for each zone</p>
      </div>

      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6 mb-6">
        <h2 className="font-semibold text-gray-800 mb-4 flex items-center gap-2">
          <Plus size={18} className="text-emerald-500" />
          Add New Schedule
        </h2>
        <form onSubmit={handleCreate} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="relative lg:col-span-2">
            <MapPin size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <select value={form.zone_id} onChange={(e) => setForm({ ...form, zone_id: e.target.value })} required
              className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all appearance-none">
              <option value="">Select zone</option>
              {zones.map((z) => <option key={z.id} value={z.id}>{z.name} ({z.city})</option>)}
            </select>
          </div>

          <select value={form.waste_type} onChange={(e) => setForm({ ...form, waste_type: e.target.value })}
            className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all">
            {WASTE_TYPES.map((w) => <option key={w} value={w}>{w.charAt(0).toUpperCase() + w.slice(1)}</option>)}
          </select>

          <select value={form.day_of_week} onChange={(e) => setForm({ ...form, day_of_week: Number(e.target.value) })}
            className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all">
            {DAYS.map((d, i) => <option key={i} value={i}>{d}</option>)}
          </select>

          <input type="time" value={form.time_window_start} onChange={(e) => setForm({ ...form, time_window_start: e.target.value })}
            className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all" />

          <input type="time" value={form.time_window_end} onChange={(e) => setForm({ ...form, time_window_end: e.target.value })}
            className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all" />

          <button type="submit" disabled={submitting}
            className="col-span-full sm:col-span-2 lg:col-span-1 px-6 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-medium rounded-xl hover:from-emerald-600 hover:to-teal-700 transition-all disabled:opacity-60">
            {submitting ? 'Adding...' : 'Add Schedule'}
          </button>
        </form>
      </div>

      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
          <h2 className="font-semibold text-gray-800">All Schedules</h2>
          <span className="text-xs text-gray-500">{schedules.length} schedule{schedules.length !== 1 ? 's' : ''}</span>
        </div>
        {schedules.length === 0 ? (
          <div className="p-12 text-center">
            <Calendar size={48} className="mx-auto text-gray-300 mb-3" />
            <p className="text-gray-500">No schedules created yet</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {schedules.map((s) => (
              <div key={s.id} className="px-6 py-4 flex items-center justify-between hover:bg-gray-50 transition-colors">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 bg-purple-50 rounded-xl flex items-center justify-center">
                    <Calendar size={20} className="text-purple-600" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="font-medium text-gray-800">{DAYS[s.day_of_week]}</span>
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${
                        s.waste_type === 'wet' ? 'bg-lime-100 text-lime-700' :
                        s.waste_type === 'dry' ? 'bg-blue-100 text-blue-700' :
                        'bg-purple-100 text-purple-700'
                      }`}>
                        {s.waste_type}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-sm text-gray-500">
                      <span className="flex items-center gap-1"><MapPin size={14} />{getZoneName(s.zone_id)}</span>
                      <span className="flex items-center gap-1"><Clock size={14} />{s.time_window_start} – {s.time_window_end}</span>
                    </div>
                  </div>
                </div>
                <button onClick={() => handleDelete(s.id)}
                  className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all">
                  <Trash2 size={18} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </AdminLayout>
  )
}
