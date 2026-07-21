import { useState, useEffect, useRef } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { Trash2, Mail, Lock, User, Phone, MapPin, Crosshair } from 'lucide-react'
import toast from 'react-hot-toast'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

delete L.Icon.Default.prototype._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
})

export default function RegisterPage() {
  const [form, setForm] = useState({
    username: '', email: '', password: '', role: 'citizen', phone: '',
    latitude: null, longitude: null, zoneName: null, zoneResolved: false,
  })
  const [loading, setLoading] = useState(false)
  const [showLocation, setShowLocation] = useState(false)
  const { register: authRegister } = useAuth()
  const navigate = useNavigate()
  const mapRef = useRef(null)
  const markerRef = useRef(null)

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (form.role === 'citizen' && !showLocation) {
      setShowLocation(true)
      return
    }
    setLoading(true)
    try {
      const payload = {
        username: form.username,
        email: form.email,
        password: form.password,
        role: form.role,
        phone: form.phone || undefined,
      }
      if (form.latitude != null) {
        payload.latitude = form.latitude
        payload.longitude = form.longitude
      }
      await authRegister(payload)
      toast.success('Account created! Redirecting to login...')
      setTimeout(() => navigate('/login'), 1500)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setLoading(false)
    }
  }

  const getLocation = () => {
    if (!navigator.geolocation) {
      toast.error('Geolocation not supported by your browser')
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        placeMarker(pos.coords.latitude, pos.coords.longitude)
        toast.success('Location captured')
      },
      () => toast.error('Could not get location. Drop a pin on the map instead.'),
      { enableHighAccuracy: true, timeout: 10000 },
    )
  }

  const placeMarker = (lat, lng) => {
    setForm({ ...form, latitude: lat, longitude: lng, zoneName: `(${lat.toFixed(4)}, ${lng.toFixed(4)})` })
    if (markerRef.current && mapRef.current) {
      markerRef.current.setLatLng([lat, lng])
      mapRef.current.setView([lat, lng], 13)
    }
  }

  const skipLocation = () => {
    setShowLocation(false)
    setLoading(true)
    handleSubmit({ preventDefault: () => {} })
  }

  useEffect(() => {
    if (!showLocation) return
    const timer = setTimeout(() => {
      const container = document.getElementById('reg-map')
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
  }, [showLocation])

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-emerald-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-2xl shadow-lg shadow-emerald-200 mb-4">
            <Trash2 size={32} className="text-white" />
          </div>
          <h1 className="text-3xl font-extrabold text-gray-900">Join EcoCollect</h1>
          <p className="text-gray-500 mt-1">Create your account</p>
        </div>

        <div className="bg-white rounded-2xl shadow-xl shadow-gray-200/50 p-8">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Email</label>
              <div className="relative">
                <Mail size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                <input type="email" name="email" value={form.email} onChange={handleChange} required placeholder="you@example.com"
                  className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all" />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Username</label>
              <div className="relative">
                <User size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                <input type="text" name="username" value={form.username} onChange={handleChange} required placeholder="your_username"
                  className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all" />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Password</label>
              <div className="relative">
                <Lock size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                <input type="password" name="password" value={form.password} onChange={handleChange} required placeholder="••••••••"
                  className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all" />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Role</label>
              <div className="relative">
                <User size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                <select name="role" value={form.role} onChange={handleChange}
                  className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all appearance-none">
                  <option value="citizen">Citizen</option>
                  <option value="collector">Collector</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Phone <span className="text-gray-400">(optional)</span></label>
              <div className="relative">
                <Phone size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                <input type="text" name="phone" value={form.phone} onChange={handleChange} placeholder="+1 555-123-4567"
                  className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all" />
              </div>
            </div>

            {showLocation && (
              <div className="space-y-3">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  <MapPin size={16} className="inline mr-1" />
                  Your Location <span className="text-gray-400">(drag pin or click map)</span>
                </label>
                <div id="reg-map" style={{ height: '250px', width: '100%', borderRadius: '12px' }} className="border border-gray-200" />
                {form.latitude != null && (
                  <p className="text-xs text-emerald-600">
                    Selected: {form.latitude.toFixed(4)}, {form.longitude.toFixed(4)}
                  </p>
                )}
                <button type="button" onClick={getLocation}
                  className="w-full py-2.5 bg-gray-100 text-gray-700 font-medium rounded-xl hover:bg-gray-200 transition-all flex items-center justify-center gap-2">
                  <Crosshair size={18} /> Use My Location
                </button>
              </div>
            )}

            {form.role === 'citizen' && !showLocation ? (
              <button type="submit"
                className="w-full py-2.5 bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-semibold rounded-xl hover:from-emerald-600 hover:to-teal-700 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 transition-all flex items-center justify-center gap-2">
                <MapPin size={18} /> Next — Set Location
              </button>
            ) : (
              <button type="submit" disabled={loading}
                className="w-full py-2.5 bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-semibold rounded-xl hover:from-emerald-600 hover:to-teal-700 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 transition-all disabled:opacity-60">
                {loading ? 'Creating account...' : 'Create account'}
              </button>
            )}

            {showLocation && (
              <button type="button" onClick={skipLocation}
                className="w-full py-2 text-sm text-gray-400 hover:text-gray-600 transition-colors">
                Skip location setup
              </button>
            )}
          </form>

          <p className="text-center text-sm text-gray-500 mt-6">
            Already have an account?{' '}
            <Link to="/login" className="font-medium text-emerald-600 hover:text-emerald-700 transition-colors">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
