import { useState, useEffect } from 'react'
import { api } from '../../api/client'
import { AdminLayout } from '../../components/Layout'
import LoadingSpinner from '../../components/LoadingSpinner'
import { Users, UserCheck, UserX, Shield, Search, Trash2, ToggleLeft, ToggleRight } from 'lucide-react'
import toast from 'react-hot-toast'

const roleBadge = {
  admin: 'bg-purple-100 text-purple-700',
  collector: 'bg-blue-100 text-blue-700',
  citizen: 'bg-emerald-100 text-emerald-700',
}

export default function AdminUsers() {
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [roleFilter, setRoleFilter] = useState('')
  const [search, setSearch] = useState('')

  const load = () => {
    const params = {}
    if (roleFilter) params.role = roleFilter
    api.getUsers(params).then(setUsers).catch(() => {}).finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [roleFilter])

  const handleSuspend = async (id) => {
    try {
      await api.suspendUser(id)
      toast.success('User suspended')
      load()
    } catch (err) { toast.error(err.message) }
  }

  const handleUnsuspend = async (id) => {
    try {
      await api.unsuspendUser(id)
      toast.success('User unsuspended')
      load()
    } catch (err) { toast.error(err.message) }
  }

  const handleDelete = async (id) => {
    if (!confirm('Delete this user permanently?')) return
    try {
      await api.deleteUser(id)
      toast.success('User deleted')
      load()
    } catch (err) { toast.error(err.message) }
  }

  const filtered = users.filter(u =>
    !search || u.email.toLowerCase().includes(search.toLowerCase()) || u.username.toLowerCase().includes(search.toLowerCase())
  )

  if (loading) return <AdminLayout><LoadingSpinner /></AdminLayout>

  return (
    <AdminLayout>
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-800 mb-1">User Management</h1>
        <p className="text-gray-500">Manage all accounts — citizens, collectors, and admins</p>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="relative flex-1">
          <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
          <input placeholder="Search by email or username..." value={search} onChange={e => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20" />
        </div>
        <div className="flex gap-2">
          {['', 'admin', 'collector', 'citizen'].map(r => (
            <button key={r} onClick={() => setRoleFilter(r)}
              className={`px-4 py-2.5 rounded-xl text-sm font-medium transition-all ${roleFilter === r ? 'bg-emerald-500 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'}`}>
              {r || 'All'}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
          <h2 className="font-semibold text-gray-800">All Accounts</h2>
          <span className="text-xs text-gray-500">{filtered.length} user{filtered.length !== 1 ? 's' : ''}</span>
        </div>
        {filtered.length === 0 ? (
          <div className="p-12 text-center">
            <Users size={48} className="mx-auto text-gray-300 mb-3" />
            <p className="text-gray-500">No users found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-gray-50">
                  <th className="text-left px-6 py-3 text-xs font-semibold text-gray-500 uppercase">User</th>
                  <th className="text-left px-6 py-3 text-xs font-semibold text-gray-500 uppercase">Role</th>
                  <th className="text-left px-6 py-3 text-xs font-semibold text-gray-500 uppercase">Status</th>
                  <th className="text-left px-6 py-3 text-xs font-semibold text-gray-500 uppercase">Zone</th>
                  <th className="text-right px-6 py-3 text-xs font-semibold text-gray-500 uppercase">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filtered.map(u => (
                  <tr key={u.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 bg-gradient-to-br from-emerald-100 to-teal-100 rounded-full flex items-center justify-center">
                          <Shield size={16} className="text-emerald-600" />
                        </div>
                        <div>
                          <p className="font-medium text-gray-800 text-sm">{u.username}</p>
                          <p className="text-xs text-gray-500">{u.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex px-2.5 py-1 rounded-full text-xs font-medium ${roleBadge[u.role]}`}>
                        {u.role}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      {u.is_active ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
                          <UserCheck size={14} /> Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-red-700 bg-red-50 px-2.5 py-1 rounded-full">
                          <UserX size={14} /> Suspended
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500">{u.zone_id ? u.zone_id.slice(0, 8) + '...' : '—'}</td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        {u.is_active ? (
                          <button onClick={() => handleSuspend(u.id)} className="p-2 text-amber-500 hover:bg-amber-50 rounded-lg transition-all" title="Suspend">
                            <ToggleRight size={18} />
                          </button>
                        ) : (
                          <button onClick={() => handleUnsuspend(u.id)} className="p-2 text-emerald-500 hover:bg-emerald-50 rounded-lg transition-all" title="Unsuspend">
                            <ToggleLeft size={18} />
                          </button>
                        )}
                        <button onClick={() => handleDelete(u.id)} className="p-2 text-red-400 hover:bg-red-50 rounded-lg transition-all" title="Delete">
                          <Trash2 size={18} />
                        </button>
                      </div>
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
