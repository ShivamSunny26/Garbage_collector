import { NavLink } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import {
  LayoutDashboard, MapPin, Calendar, BarChart3, LogOut, Trash2,
  User, ChevronLeft, Users, CreditCard, ListTodo
} from 'lucide-react'

const navItems = [
  { to: '/admin', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/admin/users', icon: Users, label: 'Users' },
  { to: '/admin/zones', icon: MapPin, label: 'Zones' },
  { to: '/admin/schedules', icon: Calendar, label: 'Schedules' },
  { to: '/admin/plans', icon: CreditCard, label: 'Plans' },
  { to: '/admin/requests', icon: ListTodo, label: 'Requests' },
  { to: '/admin/analytics', icon: BarChart3, label: 'Analytics' },
]

export default function Sidebar({ collapsed, onToggle }) {
  const { user, logout } = useAuth()

  return (
    <aside className={`${collapsed ? 'w-20' : 'w-64'} bg-white border-r border-gray-200 flex flex-col transition-all duration-300 h-screen sticky top-0`}>
      <div className="flex items-center gap-3 px-6 h-16 border-b border-gray-100">
        <div className="w-9 h-9 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-xl flex items-center justify-center shrink-0">
          <Trash2 size={18} className="text-white" />
        </div>
        {!collapsed && (
          <span className="font-bold text-lg text-gray-800 whitespace-nowrap">EcoCollect</span>
        )}
      </div>

      <nav className="flex-1 py-4 px-3 space-y-1">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/admin'}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                isActive
                  ? 'bg-emerald-50 text-emerald-700 shadow-sm'
                  : 'text-gray-500 hover:bg-gray-100 hover:text-gray-700'
              }`
            }
          >
            <item.icon size={20} className="shrink-0" />
            {!collapsed && item.label}
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-gray-100 px-3 py-4 space-y-2">
        <div className="flex items-center gap-3 px-3 py-2 text-sm text-gray-500">
          <div className="w-8 h-8 bg-gradient-to-br from-emerald-100 to-teal-100 rounded-full flex items-center justify-center shrink-0">
            <User size={16} className="text-emerald-600" />
          </div>
          {!collapsed && (
            <div className="truncate">
              <p className="font-medium text-gray-700 truncate">{user?.email}</p>
              <p className="text-xs capitalize text-gray-400">{user?.role}</p>
            </div>
          )}
        </div>
        <button
          onClick={logout}
          className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-red-500 hover:bg-red-50 transition-all w-full"
        >
          <LogOut size={20} className="shrink-0" />
          {!collapsed && 'Logout'}
        </button>
      </div>

      <button
        onClick={onToggle}
        className="h-10 border-t border-gray-100 flex items-center justify-center text-gray-400 hover:text-gray-600 transition-colors"
      >
        <ChevronLeft size={18} className={`transition-transform ${collapsed ? 'rotate-180' : ''}`} />
      </button>
    </aside>
  )
}
