import { useState } from 'react'
import { Search, Bell, Calendar, ChevronDown } from 'lucide-react'
import { useAuthStore } from '@/store/authStore'
import { formatDate, getTodayISO } from '@/lib/utils'

export default function TopBar({ sidebarCollapsed }) {
  const { profile } = useAuthStore()
  const [searchFocused, setSearchFocused] = useState(false)
  const today = formatDate(getTodayISO())

  return (
    <header
      className={`
        fixed top-0 right-0 h-16 bg-bg-secondary border-b border-bg-border
        flex items-center px-6 gap-4 z-20
        transition-all duration-300
        ${sidebarCollapsed ? 'left-16' : 'left-60'}
      `}
    >
      {/* Search */}
      <div className={`relative flex-1 max-w-md transition-all ${searchFocused ? 'max-w-lg' : ''}`}>
        <Search
          size={14}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted"
        />
        <input
          type="text"
          placeholder="Search parties, staff, call logs…"
          className="input pl-9 pr-4 py-2 text-sm h-9 w-full"
          onFocus={() => setSearchFocused(true)}
          onBlur={() => setSearchFocused(false)}
        />
      </div>

      <div className="flex items-center gap-2 ml-auto">
        {/* Date */}
        <div className="hidden sm:flex items-center gap-2 text-sm text-text-muted bg-bg-elevated border border-bg-border rounded-lg px-3 py-2 h-9">
          <Calendar size={13} />
          <span className="font-mono text-xs">{today}</span>
        </div>

        {/* Live indicator */}
        <div className="flex items-center gap-2 text-xs text-accent-green bg-accent-green/10 border border-accent-green/20 rounded-lg px-3 py-2 h-9">
          <span className="live-dot" />
          <span className="hidden sm:block font-medium">Live</span>
        </div>

        {/* Notifications */}
        <button className="btn-icon relative">
          <Bell size={16} />
          <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-accent-red" />
        </button>
      </div>
    </header>
  )
}
