import { NavLink, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard, Phone, BarChart3, Users, Building2,
  Tag, MapPin, TrendingUp, FileText, LogOut, ChevronRight,
  Bell, MessageSquare
} from 'lucide-react'
import { useAuthStore } from '@/store/authStore'
import { getInitials, ROLE_META } from '@/lib/utils'
import toast from 'react-hot-toast'

const NAV_ITEMS = [
  {
    group: 'Main',
    items: [
      { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard',  roles: ['super_admin','admin','team_leader','staff'] },
      { to: '/calls',     icon: Phone,           label: 'My Calls',   roles: ['super_admin','admin','team_leader','staff'] },
      { to: '/followups', icon: Bell,            label: 'Follow-ups', roles: ['super_admin','admin','team_leader','staff'] },
    ],
  },
  {
    group: 'Analytics',
    items: [
      { to: '/tracker', icon: BarChart3,  label: 'Call Tracker', roles: ['super_admin','admin','team_leader'] },
      { to: '/sales',   icon: TrendingUp, label: 'Sales Data',   roles: ['super_admin','admin'] },
      { to: '/reports', icon: FileText,   label: 'Reports',      roles: ['super_admin','admin','team_leader'] },
    ],
  },
  {
    group: 'Masters',
    items: [
      { to: '/masters/parties',    icon: Building2,    label: 'Parties',    roles: ['super_admin','admin'] },
      { to: '/masters/staff',      icon: Users,        label: 'Staff',      roles: ['super_admin','admin'] },
      { to: '/masters/categories', icon: Tag,          label: 'Categories', roles: ['super_admin','admin'] },
      { to: '/masters/cities',     icon: MapPin,       label: 'Cities',     roles: ['super_admin','admin'] },
      { to: '/masters/remarks',    icon: MessageSquare,label: 'Remarks',    roles: ['super_admin','admin'] },
    ],
  },
]

export default function Sidebar({ collapsed, onToggle }) {
  const { profile, signOut } = useAuthStore()
  const navigate = useNavigate()
  const role = profile?.role
  const roleMeta = ROLE_META[role] || { label: '...', color: 'text-text-muted' }

  const handleSignOut = async () => {
    await signOut()
    toast.success('Signed out')
    navigate('/login')
  }

  return (
    <aside className={`flex flex-col bg-bg-secondary border-r border-bg-border transition-all duration-300 ease-in-out ${collapsed ? 'w-16' : 'w-60'} fixed top-0 left-0 h-screen z-30`}>
      <div className={`flex items-center gap-3 px-4 h-16 border-b border-bg-border shrink-0 ${collapsed ? 'justify-center' : ''}`}>
        <div className="w-8 h-8 rounded-lg bg-accent-blue/10 border border-accent-blue/30 flex items-center justify-center shrink-0">
          <svg width="16" height="16" viewBox="0 0 32 32" fill="none">
            <path d="M6 8C6 6.9 6.9 6 8 6H24C25.1 6 26 6.9 26 8V20C26 21.1 25.1 22 24 22H18L13 27V22H8C6.9 22 6 21.1 6 20V8Z" stroke="#3B82F6" strokeWidth="2" strokeLinejoin="round"/>
            <circle cx="11" cy="14" r="1.5" fill="#3B82F6"/>
            <circle cx="16" cy="14" r="1.5" fill="#3B82F6"/>
            <circle cx="21" cy="14" r="1.5" fill="#3B82F6"/>
          </svg>
        </div>
        {!collapsed && <span className="font-bold text-text-primary text-sm whitespace-nowrap">TeleSales Pro</span>}
        {!collapsed && (
          <button onClick={onToggle} className="ml-auto btn-icon text-text-muted">
            <ChevronRight size={14} />
          </button>
        )}
        {collapsed && (
          <button onClick={onToggle} className="absolute -right-3 top-5 w-6 h-6 rounded-full bg-bg-elevated border border-bg-border flex items-center justify-center text-text-muted hover:text-text-primary">
            <ChevronRight size={12} className="rotate-180" />
          </button>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto py-4 px-2 space-y-6">
        {NAV_ITEMS.map(group => {
          const visibleItems = group.items.filter(item => item.roles.includes(role))
          if (!visibleItems.length) return null
          return (
            <div key={group.group}>
              {!collapsed && (
                <div className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-widest text-text-muted">
                  {group.group}
                </div>
              )}
              <div className="space-y-0.5">
                {visibleItems.map(item => (
                  <NavLink key={item.to} to={item.to}
                    className={({ isActive }) => `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${isActive ? 'bg-accent-blue/10 text-accent-blue border border-accent-blue/20' : 'text-text-secondary hover:text-text-primary hover:bg-bg-elevated'} ${collapsed ? 'justify-center' : ''}`}
                    title={collapsed ? item.label : undefined}>
                    <item.icon size={17} className="shrink-0" />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </NavLink>
                ))}
              </div>
            </div>
          )
        })}
      </nav>

      <div className={`border-t border-bg-border p-3 shrink-0 ${collapsed ? 'flex justify-center' : ''}`}>
        {collapsed ? (
          <div className="w-8 h-8 rounded-full bg-accent-blue/20 border border-accent-blue/30 flex items-center justify-center text-accent-blue text-xs font-bold">
            {getInitials(profile?.full_name || '')}
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-accent-blue/20 border border-accent-blue/30 flex items-center justify-center text-accent-blue text-sm font-bold shrink-0">
              {getInitials(profile?.full_name || '')}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-semibold text-text-primary truncate">{profile?.full_name}</div>
              <div className={`text-xs ${roleMeta.color}`}>{roleMeta.label}</div>
            </div>
            <button onClick={handleSignOut} className="btn-icon text-text-muted hover:text-accent-red" title="Sign out">
              <LogOut size={15} />
            </button>
          </div>
        )}
      </div>
    </aside>
  )
}