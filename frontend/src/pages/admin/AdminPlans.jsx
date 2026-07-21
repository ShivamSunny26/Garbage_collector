import { useState, useEffect } from 'react'
import { api } from '../../api/client'
import { AdminLayout } from '../../components/Layout'
import LoadingSpinner from '../../components/LoadingSpinner'
import { CreditCard, Plus, Trash2, DollarSign, CalendarDays, Repeat } from 'lucide-react'
import toast from 'react-hot-toast'

export default function AdminPlans() {
  const [plans, setPlans] = useState([])
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState({ name: '', description: '', price: 0, duration_days: 30, requests_per_month: 10 })
  const [submitting, setSubmitting] = useState(false)

  const load = () => api.getAllPlans().then(setPlans).catch(() => {}).finally(() => setLoading(false))
  useEffect(() => { load() }, [])

  const handleCreate = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    try {
      await api.createPlan({ ...form, price: Number(form.price), duration_days: Number(form.duration_days), requests_per_month: Number(form.requests_per_month) || null })
      toast.success('Plan created')
      setForm({ name: '', description: '', price: 0, duration_days: 30, requests_per_month: 10 })
      load()
    } catch (err) { toast.error(err.message) }
    finally { setSubmitting(false) }
  }

  const handleDelete = async (id) => {
    if (!confirm('Deactivate this plan?')) return
    try {
      await api.deletePlan(id)
      toast.success('Plan deactivated')
      load()
    } catch (err) { toast.error(err.message) }
  }

  if (loading) return <AdminLayout><LoadingSpinner /></AdminLayout>

  return (
    <AdminLayout>
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-800 mb-1">Subscription Plans</h1>
        <p className="text-gray-500">Manage pricing plans for citizens</p>
      </div>

      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6 mb-6">
        <h2 className="font-semibold text-gray-800 mb-4 flex items-center gap-2">
          <Plus size={18} className="text-emerald-500" /> Add New Plan
        </h2>
        <form onSubmit={handleCreate} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <input placeholder="Name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required
            className="lg:col-span-2 px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20" />
          <input placeholder="Description" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })}
            className="lg:col-span-2 px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20" />
          <div className="relative">
            <DollarSign size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input type="number" step="0.01" placeholder="Price" value={form.price} onChange={e => setForm({ ...form, price: e.target.value })} required
              className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20" />
          </div>
          <div className="relative">
            <CalendarDays size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input type="number" placeholder="Days" value={form.duration_days} onChange={e => setForm({ ...form, duration_days: e.target.value })} required
              className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20" />
          </div>
          <div className="relative">
            <Repeat size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input type="number" placeholder="Req/month" value={form.requests_per_month} onChange={e => setForm({ ...form, requests_per_month: e.target.value })}
              className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20" />
          </div>
          <button type="submit" disabled={submitting}
            className="px-6 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-medium rounded-xl hover:from-emerald-600 hover:to-teal-700 transition-all disabled:opacity-60">
            {submitting ? 'Adding...' : 'Add Plan'}
          </button>
        </form>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {plans.map(p => (
          <div key={p.id} className={`bg-white rounded-2xl border-2 shadow-sm p-6 ${p.is_active ? 'border-emerald-200' : 'border-gray-200 opacity-60'}`}>
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-xl flex items-center justify-center">
                <CreditCard size={24} className="text-white" />
              </div>
              {!p.is_active && <span className="text-xs font-medium text-gray-500 bg-gray-100 px-2 py-1 rounded-full">Inactive</span>}
            </div>
            <h3 className="text-lg font-bold text-gray-800 mb-1">{p.name}</h3>
            <p className="text-sm text-gray-500 mb-4">{p.description || '—'}</p>
            <div className="flex items-baseline gap-1 mb-4">
              <span className="text-3xl font-extrabold text-gray-900">${p.price}</span>
              <span className="text-sm text-gray-500">/{p.duration_days}d</span>
            </div>
            <div className="space-y-2 text-sm text-gray-600 mb-4">
              <p>⏱ {p.duration_days} days validity</p>
              <p>📦 {p.requests_per_month ? `${p.requests_per_month} requests/month` : 'Unlimited requests'}</p>
            </div>
            <button onClick={() => handleDelete(p.id)} className="w-full py-2 border border-red-200 text-red-500 rounded-xl text-sm font-medium hover:bg-red-50 transition-all">
              Deactivate
            </button>
          </div>
        ))}
      </div>
    </AdminLayout>
  )
}
