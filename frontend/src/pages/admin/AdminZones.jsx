import { useState, useEffect, useRef } from 'react'
import { api } from '../../api/client'
import { AdminLayout } from '../../components/Layout'
import LoadingSpinner from '../../components/LoadingSpinner'
import { MapPin, Plus, Trash2, Building2, Edit3, Map as MapIcon } from 'lucide-react'
import toast from 'react-hot-toast'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import 'leaflet-draw'
import 'leaflet-draw/dist/leaflet.draw.css'

const DRAW_COLOR = '#059669'

export default function AdminZones() {
  const [zones, setZones] = useState([])
  const [name, setName] = useState('')
  const [city, setCity] = useState('')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [showMap, setShowMap] = useState(false)
  const [editingZone, setEditingZone] = useState(null)
  const [drawnCoords, setDrawnCoords] = useState(null)
  const [centerLat, setCenterLat] = useState('')
  const [centerLng, setCenterLng] = useState('')
  const mapRef = useRef(null)
  const drawControlRef = useRef(null)

  const load = () => api.getZones().then(setZones).catch(() => {}).finally(() => setLoading(false))
  useEffect(() => { load() }, [])

  const openMap = (zone) => {
    setEditingZone(zone)
    setDrawnCoords(zone?.boundary?.coordinates?.[0] || null)
    setCenterLat(zone?.center_lat ?? '')
    setCenterLng(zone?.center_lng ?? '')
    setShowMap(true)
  }

  useEffect(() => {
    if (!showMap) return
    const timer = setTimeout(() => {
      const container = document.getElementById('zone-map')
      if (!container || mapRef.current) return
      container.innerHTML = ''

      const map = L.map(container, { zoomControl: true }).setView([20.5937, 78.9629], 5)
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap',
      }).addTo(map)

      const drawnItems = new L.FeatureGroup()
      map.addLayer(drawnItems)

      if (drawnCoords) {
        const latlngs = drawnCoords.map((c) => [c[1], c[0]])
        const polygon = L.polygon(latlngs, { color: DRAW_COLOR })
        drawnItems.addLayer(polygon)
        map.fitBounds(polygon.getBounds().pad(0.1))
      }

      const drawControl = new L.Control.Draw({
        edit: { featureGroup: drawnItems },
        draw: {
          polygon: { shapeOptions: { color: DRAW_COLOR }, allowIntersection: false },
          rectangle: false,
          circle: false,
          circlemarker: false,
          marker: true,
          polyline: false,
        },
      })
      map.addControl(drawControl)

      map.on(L.Draw.Event.CREATED, (e) => {
        drawnItems.clearLayers()
        drawnItems.addLayer(e.layer)
        const coords = e.layer.getLatLngs()[0].map((ll) => [ll.lng, ll.lat])
        setDrawnCoords(coords)
        const bounds = e.layer.getBounds()
        setCenterLat(String(bounds.getCenter().lat))
        setCenterLng(String(bounds.getCenter().lng))
      })

      map.on(L.Draw.Event.EDITED, () => {
        drawnItems.eachLayer((layer) => {
          if (layer.getLatLngs) {
            const coords = layer.getLatLngs()[0].map((ll) => [ll.lng, ll.lat])
            setDrawnCoords(coords)
            const bounds = layer.getBounds()
            setCenterLat(String(bounds.getCenter().lat))
            setCenterLng(String(bounds.getCenter().lng))
          }
        })
      })

      map.on(L.Draw.Event.DELETED, () => {
        setDrawnCoords(null)
      })

      map.on('click', (e) => {
        setCenterLat(String(e.latlng.lat))
        setCenterLng(String(e.latlng.lng))
      })

      mapRef.current = map
    }, 200)
    return () => { clearTimeout(timer); mapRef.current = null }
  }, [showMap])

  const closeMap = () => {
    setShowMap(false)
    setEditingZone(null)
    setDrawnCoords(null)
    setCenterLat('')
    setCenterLng('')
  }

  const handleSaveZone = async () => {
    if (!name.trim() || !city.trim()) {
      toast.error('Name and city are required')
      return
    }
    setSubmitting(true)
    try {
      const payload = {
        name: name.trim(),
        city: city.trim(),
        center_lat: centerLat ? parseFloat(centerLat) : null,
        center_lng: centerLng ? parseFloat(centerLng) : null,
      }
      if (drawnCoords) {
        payload.boundary = { type: 'Polygon', coordinates: [drawnCoords] }
      }
      if (editingZone) {
        await api.updateZone(editingZone.id, payload)
        toast.success('Zone updated')
      } else {
        await api.createZone(payload)
        toast.success(`Zone "${name}" created`)
      }
      setName('')
      setCity('')
      closeMap()
      load()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = async (id) => {
    if (!confirm('Delete this zone? This action cannot be undone.')) return
    try {
      await api.deleteZone(id)
      toast.success('Zone deleted')
      load()
    } catch (err) {
      toast.error(err.message)
    }
  }

  const handleEdit = (zone) => {
    setName(zone.name)
    setCity(zone.city)
    openMap(zone)
  }

  if (loading) return <AdminLayout><LoadingSpinner /></AdminLayout>

  return (
    <AdminLayout>
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-800 mb-1">Zones</h1>
        <p className="text-gray-500">Manage waste collection zones with polygon boundaries</p>
      </div>

      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6 mb-6">
        <h2 className="font-semibold text-gray-800 mb-4 flex items-center gap-2">
          <Plus size={18} className="text-emerald-500" />
          Add New Zone
        </h2>
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <MapPin size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              placeholder="Zone name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all"
            />
          </div>
          <div className="relative flex-1">
            <Building2 size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              placeholder="City"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              required
              className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all"
            />
          </div>
          <button onClick={() => openMap(null)}
            className="px-6 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-medium rounded-xl hover:from-emerald-600 hover:to-teal-700 transition-all whitespace-nowrap flex items-center gap-2">
            <MapIcon size={18} /> Draw on Map
          </button>
        </div>
      </div>

      {showMap && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-100 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-gray-800">
                {editingZone ? 'Edit Zone' : 'Draw Zone Boundary'}
              </h3>
              <button onClick={closeMap} className="text-gray-400 hover:text-gray-600 text-xl leading-none">&times;</button>
            </div>
            <div className="p-6 space-y-4">
              <div className="flex gap-3">
                <input placeholder="Zone name" value={name} onChange={(e) => setName(e.target.value)}
                  className="flex-1 px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm" />
                <input placeholder="City" value={city} onChange={(e) => setCity(e.target.value)}
                  className="flex-1 px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm" />
              </div>
              <div id="zone-map" style={{ height: '400px', width: '100%', borderRadius: '12px' }} className="border border-gray-200" />
              <p className="text-xs text-gray-500">Use the polygon draw tool (left toolbar) to draw the zone boundary. Click the map to set center point.</p>
              <div className="flex gap-3">
                <div className="flex-1">
                  <label className="text-xs text-gray-500">Center Lat</label>
                  <input value={centerLat} onChange={(e) => setCenterLat(e.target.value)}
                    className="w-full px-3 py-1.5 bg-gray-50 border border-gray-200 rounded-lg text-sm" />
                </div>
                <div className="flex-1">
                  <label className="text-xs text-gray-500">Center Lng</label>
                  <input value={centerLng} onChange={(e) => setCenterLng(e.target.value)}
                    className="w-full px-3 py-1.5 bg-gray-50 border border-gray-200 rounded-lg text-sm" />
                </div>
              </div>
            </div>
            <div className="p-6 border-t border-gray-100 flex justify-end gap-3">
              <button onClick={closeMap} className="px-5 py-2.5 text-gray-600 bg-gray-100 rounded-xl hover:bg-gray-200 transition-all">
                Cancel
              </button>
              <button onClick={handleSaveZone} disabled={submitting}
                className="px-5 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-medium rounded-xl hover:from-emerald-600 hover:to-teal-700 transition-all disabled:opacity-60">
                {submitting ? 'Saving...' : (editingZone ? 'Update Zone' : 'Create Zone')}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
          <h2 className="font-semibold text-gray-800">All Zones</h2>
          <span className="text-xs text-gray-500">{zones.length} zone{zones.length !== 1 ? 's' : ''}</span>
        </div>
        {zones.length === 0 ? (
          <div className="p-12 text-center">
            <MapPin size={48} className="mx-auto text-gray-300 mb-3" />
            <p className="text-gray-500">No zones created yet</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {zones.map((z) => (
              <div key={z.id} className="px-6 py-4 flex items-center justify-between hover:bg-gray-50 transition-colors">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 bg-emerald-50 rounded-xl flex items-center justify-center">
                    <MapPin size={20} className="text-emerald-600" />
                  </div>
                  <div>
                    <p className="font-medium text-gray-800">{z.name}</p>
                    <p className="text-sm text-gray-500">{z.city}{z.boundary ? ' • Polygon defined' : ' • No boundary'}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={() => handleEdit(z)}
                    className="p-2 text-gray-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-all">
                    <Edit3 size={18} />
                  </button>
                  <button onClick={() => handleDelete(z.id)}
                    className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all">
                    <Trash2 size={18} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AdminLayout>
  )
}
