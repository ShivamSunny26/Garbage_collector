import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { api } from '../../api/client'
import { SimpleLayout } from '../../components/Layout'
import LoadingSpinner from '../../components/LoadingSpinner'
import { CreditCard, CheckCircle, Clock, Zap } from 'lucide-react'
import toast from 'react-hot-toast'

export default function SubscriptionPage() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [plans, setPlans] = useState([])
  const [mySub, setMySub] = useState(null)
  const [loading, setLoading] = useState(true)
  const [subscribing, setSubscribing] = useState(null)

  const load = async () => {
    try {
      const [p, s] = await Promise.all([
        api.getPlans(),
        api.getMySubscription(),
      ])
      setPlans(p)
      setMySub(s)
    } catch (_) {}
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  const handleSubscribe = async (planId) => {
    setSubscribing(planId)
    try {
      await api.subscribe({ plan_id: planId })
      toast.success('Subscription activated!')
      load()
    } catch (err) { toast.error(err.message) }
    finally { setSubscribing(null) }
  }

  const handleLogout = async () => { await logout(); navigate('/login') }

  if (loading) return <SimpleLayout onLogout={handleLogout}><LoadingSpinner /></SimpleLayout>

  return (
    <SimpleLayout title="Subscription Plans" subtitle="Choose a plan to access garbage collection services" onLogout={handleLogout}>
      {mySub && mySub.is_active && (
        <div className="bg-emerald-50 rounded-2xl border border-emerald-200 p-6 mb-6">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 bg-emerald-100 rounded-xl flex items-center justify-center">
              <CheckCircle size={28} className="text-emerald-600" />
            </div>
            <div>
              <h2 className="font-semibold text-emerald-800">Active Subscription</h2>
              <p className="text-sm text-emerald-600">
                {mySub.plan?.name || 'Plan'} · Expires {new Date(mySub.end_date).toLocaleDateString()}
              </p>
              {mySub.plan?.requests_per_month && (
                <p className="text-xs text-emerald-500">{mySub.plan.requests_per_month} requests/month included</p>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {plans.map(plan => {
          const isCurrentPlan = mySub?.plan_id === plan.id && mySub?.is_active
          return (
            <div key={plan.id} className={`bg-white rounded-2xl border-2 shadow-sm p-6 flex flex-col ${isCurrentPlan ? 'border-emerald-500 ring-2 ring-emerald-200' : 'border-gray-200'}`}>
              <div className="flex items-center justify-between mb-4">
                <div className="w-12 h-12 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-xl flex items-center justify-center">
                  <CreditCard size={24} className="text-white" />
                </div>
                {isCurrentPlan && (
                  <span className="text-xs font-medium text-emerald-700 bg-emerald-100 px-2.5 py-1 rounded-full">Active</span>
                )}
              </div>
              <h3 className="text-lg font-bold text-gray-800 mb-1">{plan.name}</h3>
              <p className="text-sm text-gray-500 mb-4 flex-1">{plan.description || 'Access garbage collection services'}</p>
              <div className="flex items-baseline gap-1 mb-4">
                <span className="text-3xl font-extrabold text-gray-900">${plan.price}</span>
                <span className="text-sm text-gray-500">/{plan.duration_days}d</span>
              </div>
              <div className="space-y-2 text-sm text-gray-600 mb-6">
                <p className="flex items-center gap-2"><Clock size={16} /> {plan.duration_days} days validity</p>
                <p className="flex items-center gap-2"><Zap size={16} /> {plan.requests_per_month ? `${plan.requests_per_month} requests/month` : 'Unlimited requests'}</p>
              </div>
              <button
                onClick={() => handleSubscribe(plan.id)}
                disabled={subscribing === plan.id || isCurrentPlan}
                className={`w-full py-2.5 rounded-xl text-sm font-semibold transition-all ${
                  isCurrentPlan
                    ? 'bg-gray-100 text-gray-400 cursor-default'
                    : 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white hover:from-emerald-600 hover:to-teal-700 disabled:opacity-60'
                }`}>
                {subscribing === plan.id ? 'Processing...' : isCurrentPlan ? 'Your Plan' : 'Subscribe'}
              </button>
            </div>
          )
        })}
      </div>
    </SimpleLayout>
  )
}
