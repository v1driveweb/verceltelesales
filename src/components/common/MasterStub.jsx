import { Construction } from 'lucide-react'

export function MasterStub({ icon: Icon, title, phase = '2', color = 'accent-blue' }) {
  return (
    <div className="space-y-5">
      <div className="page-header">
        <div>
          <h1 className="page-title">{title}</h1>
          <p className="page-subtitle">Enterprise master management</p>
        </div>
      </div>
      <div className="card p-12 flex flex-col items-center justify-center gap-4 text-center">
        <div className={`w-14 h-14 rounded-2xl bg-${color}/10 border border-${color}/20 flex items-center justify-center`}>
          <Icon size={28} className={`text-${color}`} />
        </div>
        <div>
          <p className="font-semibold text-text-primary">{title} — Phase {phase}</p>
          <p className="text-sm text-text-muted mt-1">Full CRUD management coming in the next build phase.</p>
        </div>
        <span className="badge bg-accent-amber/10 text-accent-amber border border-accent-amber/20">
          <Construction size={12} />
          Scheduled for Phase {phase}
        </span>
      </div>
    </div>
  )
}
