import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { api } from '../../api/client'
import { SimpleLayout } from '../../components/Layout'
import LoadingSpinner from '../../components/LoadingSpinner'
import { MapPin, Trash2, Send, Clock, CheckCircle2, XCircle, AlertCircle, Crosshair } from 'lucide-react'
import toast from 'react-hot-toast'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

delete L.Icon.Default.prototype._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
})

const statusCfg = {
  pending: { icon: AlertCircle, color: 'text-amber-600', bg: 'bg-amber-50', label: 'Waiting for picker' },
  accepted: { icon: Clock, color: 'text-blue-600', bg: 'bg-blue-50', label: 'Picker assigned' },
  in_progress: { icon: Clock, color: 'text-purple-600', bg: 'bg-purple-50', label: 'In progress' },
  completed: { icon: CheckCircle2, color: 'text-emerald-600', bg: 'bg-emerald-50', label: 'Completed' },
  cancelled: { icon: XCircle, color: 'text-gray-600', bg: 'bg-gray-50', label: 'Cancelled' },
}

export default function CitizenRequest() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [myRequests, setMyRequests] = useState([])
  const [picker, setPicker] = useState(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [form, setForm] = useState({ address: '', waste_type: 'wet', notes: '', latitude: null, longitude: null })
  const mapRef = useRef(null)
  const markerRef = useRef(null)

  const load = async () => {
    try {
      const r = await api.getMyRequests()
      setMyRequests(r)
    } catch (_) {}
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  const activeReq = myRequests.find(r => ['pending', 'accepted', 'in_progress'].includes(r.status))

  useEffect(() => {
    if (activeReq && activeReq.status === 'accepted') {
      api.getRequestPicker(activeReq.id).then(setPicker).catch(() => {})
    } else {
      setPicker(null)
    }
  }, [activeReq])

  const placeMarker = (lat, lng) => {
    setForm(f => ({ ...f, latitude: lat, longitude: lng }))
    if (markerRef.current && mapRef.current) {
      markerRef.current.setLatLng([lat, lng])
      mapRef.current.setView([lat, lng], 14)
    }
  }

  const getLocation = () => {
    if (!navigator.geolocation) {
      toast.error('Geolocation not supported')
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => placeMarker(pos.coords.latitude, pos.coords.longitude),
      () => toast.error('Could not get location. Drop a pin on the map instead.'),
      { enableHighAccuracy: true, timeout: 10000 },
    )
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      const container = document.getElementById('req-map')
      if (!container || mapRef.current) return
      container.innerHTML = ''

      const map = L.map(container, { zoomControl: true }).setView([20.5937, 78.9629], 5)
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap',
      }).addTo(map)

      const marker = L.marker([20.5937, 78.9629], { draggable: true }).addTo(map)
      markerRef.current = marker

      marker.on('dragend', () => {
        const pos = marker.getLatLng()
        placeMarker(pos.lat, pos.lng)
      })

      map.on('click', (e) => {
        placeMarker(e.latlng.lat, e.latlng.lng)
        marker.setLatLng([e.latlng.lat, e.latlng.lng])
      })

      mapRef.current = map
    }, 200)
    return () => { clearTimeout(timer); mapRef.current = null }
  }, [])

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (form.latitude == null || form.longitude == null) {
      toast.error('Drop a pin on the map to set your location')
      return
    }
    setSubmitting(true)
    try {
      await api.raiseRequest(form)
      toast.success('Request raised! Nearby pickers will be notified.')
      load()
      setForm({ address: '', waste_type: 'wet', notes: '', latitude: null, longitude: null })
      if (markerRef.current && mapRef.current) {
        markerRef.current.setLatLng([20.5937, 78.9629])
        mapRef.current.setView([20.5937, 78.9629], 5)
      }
    } catch (err) { toast.error(err.message) }
    finally { setSubmitting(false) }
  }

  const handleLogout = async () => { await logout(); navigate('/login') }

  if (loading) return <SimpleLayout onLogout={handleLogout}><LoadingSpinner /></SimpleLayout>

  return (
    <SimpleLayout title="Request Collection" subtitle="Raise a hand for garbage pickup" onLogout={handleLogout}>
      {activeReq ? (
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6 mb-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-12 h-12 bg-emerald-50 rounded-xl flex items-center justify-center">
              <Clock size={24} className="text-emerald-600" />
            </div>
            <div>
              <h2 className="font-semibold text-gray-800">Active Request</h2>
              <p className="text-sm text-gray-500">{activeReq.address}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 mb-2">
            <span className={`px-3 py-1 rounded-full text-xs font-medium ${statusCfg[activeReq.status]?.bg} ${statusCfg[activeReq.status]?.color}`}>
              {activeReq.status}
            </span>
            <span className="text-sm text-gray-500">{activeReq.waste_type}</span>
          </div>
          {picker && (
            <div className="mt-4 p-4 bg-blue-50 rounded-xl border border-blue-200">
              <p className="text-sm font-medium text-blue-800 mb-2">Picker assigned!</p>
              <p className="text-sm text-blue-700">Name: {picker.name}</p>
              {picker.phone && <p className="text-sm text-blue-700">Phone: {picker.phone}</p>}
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6 mb-6">
          <h2 className="font-semibold text-gray-800 mb-4 flex items-center gap-2">
            <Send size={18} className="text-emerald-500" /> Raise a Request
          </h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <select value={form.waste_type} onChange={e => setForm({ ...form, waste_type: e.target.value })}
                className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20">
                <option value="wet">Wet Waste</option>
                <option value="dry">Dry Waste</option>
                <option value="recyclable">Recyclable</option>
              </select>
            </div>
            <textarea placeholder="Your address" value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} required rows={2}
              className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20" />
            <textarea placeholder="Notes (optional)" value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} rows={1}
              className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20" />

            <label className="block text-sm font-medium text-gray-700">
              <MapPin size={16} className="inline mr-1" />
              Drop a pin on the map <span className="text-gray-400">(drag or click)</span>
            </label>
            <div id="req-map" style={{ height: '250px', width: '100%', borderRadius: '12px' }} className="border border-gray-200" />
            {form.latitude != null && (
              <p className="text-xs text-emerald-600">
                Location: {form.latitude.toFixed(4)}, {form.longitude.toFixed(4)}
              </p>
            )}
            <button type="button" onClick={getLocation}
              className="w-full py-2.5 bg-gray-100 text-gray-700 font-medium rounded-xl hover:bg-gray-200 transition-all flex items-center justify-center gap-2">
              <Crosshair size={18} /> Use My Location
            </button>

            <button type="submit" disabled={submitting}
              className="w-full py-2.5 bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-semibold rounded-xl hover:from-emerald-600 hover:to-teal-700 transition-all disabled:opacity-60">
              {submitting ? 'Submitting...' : 'Raise Request'}
            </button>
          </form>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100">
          <h2 className="font-semibold text-gray-800">My Request History</h2>
        </div>
        {myRequests.length === 0 ? (
          <div className="p-12 text-center">
            <Trash2 size={48} className="mx-auto text-gray-300 mb-3" />
            <p className="text-gray-500">No requests yet</p>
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
                      <p className="font-medium text-gray-800 text-sm">{r.address}</p>
                      <div className="flex items-center gap-2 text-xs text-gray-500">
                        <span>{r.waste_type}</span>
                        <span>{new Date(r.created_at).toLocaleDateString()}</span>
                      </div>
                    </div>
                  </div>
                  <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${cfg.bg} ${cfg.color}`}>
                    {r.status}
                  </span>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </SimpleLayout>
  )
}
