import { Outlet, Navigate } from 'react-router-dom'
import { useAuthStore } from '@/store/authStore'

const FEATURES = [
  { icon: '📞', title: 'Daily Call Tracking', desc: 'Log every call with status and remarks' },
  { icon: '📊', title: 'Live Leaderboard', desc: 'See who is performing best in real time' },
  { icon: '🛒', title: 'Sales Sync', desc: 'Auto-match Tally data to your parties' },
  { icon: '🔔', title: 'Follow-up Alerts', desc: 'Never miss a scheduled callback' },
]

export default function AuthLayout() {
  const { user } = useAuthStore()
  if (user) return <Navigate to="/dashboard" replace />

  return (
    <div className="min-h-screen bg-bg-primary flex">
      {/* Left panel */}
      <div className="hidden lg:flex flex-col justify-between w-[420px] bg-bg-secondary border-r border-bg-border p-10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-accent-blue/10 border border-accent-blue/30 flex items-center justify-center">
            <svg width="20" height="20" viewBox="0 0 32 32" fill="none">
              <path d="M6 8C6 6.9 6.9 6 8 6H24C25.1 6 26 6.9 26 8V20C26 21.1 25.1 22 24 22H18L13 27V22H8C6.9 22 6 21.1 6 20V8Z"
                stroke="#3B82F6" strokeWidth="2" strokeLinejoin="round"/>
              <circle cx="11" cy="14" r="1.5" fill="#3B82F6"/>
              <circle cx="16" cy="14" r="1.5" fill="#3B82F6"/>
              <circle cx="21" cy="14" r="1.5" fill="#3B82F6"/>
            </svg>
          </div>
          <span className="font-bold text-text-primary text-lg">TeleSales Pro</span>
        </div>

        <div className="space-y-3">
          <p className="text-text-muted text-xs uppercase tracking-widest font-semibold mb-4">What you get</p>
          {FEATURES.map(f => (
            <div key={f.title} className="flex items-start gap-4 p-4 card">
              <span className="text-2xl shrink-0">{f.icon}</span>
              <div>
                <p className="text-sm font-semibold text-text-primary">{f.title}</p>
                <p className="text-xs text-text-muted mt-0.5">{f.desc}</p>
              </div>
            </div>
          ))}
        </div>

        <p className="text-text-muted text-sm leading-relaxed">
          Enterprise-grade tele-sales tracking for high-performance teams. Real-time. Accurate. Actionable.
        </p>
      </div>

      {/* Right panel */}
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="w-full max-w-md animate-in">
          <Outlet />
        </div>
      </div>
    </div>
  )
}