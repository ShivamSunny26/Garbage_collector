import { useState, useEffect } from 'react'
import { api } from '../../api/client'
import { AdminLayout } from '../../components/Layout'
import LoadingSpinner from '../../components/LoadingSpinner'
import { BarChart3, TrendingUp, TrendingDown, Minus } from 'lucide-react'

export default function AdminAnalytics() {
  const [rates, setRates] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const end = new Date()
    const start = new Date()
    start.setDate(start.getDate() - 30)
    const fmt = (d) => d.toISOString().split('T')[0]
    api.getCompletionRates({ start_date: fmt(start), end_date: fmt(end) })
      .then(setRates)
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const avgRate = rates.length > 0 ? (rates.reduce((s, r) => s + r.rate, 0) / rates.length) : 0
  const totalCompleted = rates.reduce((s, r) => s + r.completed, 0)
  const totalMissed = rates.reduce((s, r) => s + r.missed, 0)

  if (loading) return <AdminLayout><LoadingSpinner /></AdminLayout>

  return (
    <AdminLayout>
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-800 mb-1">Analytics</h1>
        <p className="text-gray-500">Completion rates for the last 30 days</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mb-8">
        <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
          <div className="flex items-center gap-3 mb-3">
            <TrendingUp size={20} className={avgRate >= 80 ? 'text-emerald-500' : 'text-amber-500'} />
            <p className="text-sm text-gray-500 font-medium">Average Rate</p>
          </div>
          <p className="text-3xl font-bold text-gray-800">{avgRate.toFixed(1)}%</p>
        </div>
        <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-5 h-5 rounded bg-emerald-500" />
            <p className="text-sm text-gray-500 font-medium">Completed</p>
          </div>
          <p className="text-3xl font-bold text-emerald-600">{totalCompleted}</p>
        </div>
        <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-5 h-5 rounded bg-red-500" />
            <p className="text-sm text-gray-500 font-medium">Missed</p>
          </div>
          <p className="text-3xl font-bold text-red-600">{totalMissed}</p>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100">
          <h2 className="font-semibold text-gray-800">Zone-wise Breakdown</h2>
        </div>
        {rates.length === 0 ? (
          <div className="p-12 text-center">
            <BarChart3 size={48} className="mx-auto text-gray-300 mb-3" />
            <p className="text-gray-500">No data available for the selected period</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-gray-50">
                  <th className="text-left px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Zone</th>
                  <th className="text-center px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Total</th>
                  <th className="text-center px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Completed</th>
                  <th className="text-center px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Missed</th>
                  <th className="text-center px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Rate</th>
                  <th className="text-center px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Trend</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {rates.map((r) => (
                  <tr key={r.zone_id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-6 py-4 font-medium text-gray-800">{r.zone_name}</td>
                    <td className="px-6 py-4 text-center text-gray-600">{r.total}</td>
                    <td className="px-6 py-4 text-center text-emerald-600 font-medium">{r.completed}</td>
                    <td className="px-6 py-4 text-center text-red-600 font-medium">{r.missed}</td>
                    <td className="px-6 py-4 text-center">
                      <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${
                        r.rate >= 80 ? 'bg-emerald-50 text-emerald-700' :
                        r.rate >= 50 ? 'bg-amber-50 text-amber-700' :
                        'bg-red-50 text-red-700'
                      }`}>
                        {r.rate}%
                      </span>
                    </td>
                    <td className="px-6 py-4 text-center">
                      {r.rate >= 80 ? <TrendingUp size={18} className="inline text-emerald-500" /> :
                       r.rate >= 50 ? <Minus size={18} className="inline text-amber-500" /> :
                       <TrendingDown size={18} className="inline text-red-500" />}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AdminLayout>
  )
}
