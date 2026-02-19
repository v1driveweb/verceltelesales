import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  Search, Calendar, ChevronDown, ChevronRight,
  MessageSquare, Download, RefreshCw, Users
} from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { getTodayISO, formatTime, CALL_STATUS_META, getInitials } from '@/lib/utils'
import * as XLSX from 'xlsx'
import toast from 'react-hot-toast'

function useDailySummary(date) {
  return useQuery({
    queryKey: ['tracker-summary', date],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('v_daily_staff_summary')
        .select('*').eq('log_date', date)
        .order('coverage_pct', { ascending: false })
      if (error) throw error
      return data || []
    },
    refetchInterval: 30_000,
  })
}

function useStaffCallDetail(staffId, date) {
  return useQuery({
    queryKey: ['tracker-detail', staffId, date],
    enabled: !!staffId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('call_logs')
        .select('*, parties(name, mobile, category, cities(name))')
        .eq('staff_id', staffId).eq('log_date', date)
        .order('called_at', { ascending: false })
      if (error) throw error
      return data || []
    },
  })
}

function useAllCallsForDate(date) {
  return useQuery({
    queryKey: ['all-calls', date],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('call_logs')
        .select('*, parties(name, mobile, category), profiles(full_name, employee_code)')
        .eq('log_date', date).order('called_at', { ascending: false })
      if (error) throw error
      return data || []
    },
  })
}

function CoverageBar({ pct }) {
  const n = Number(pct) || 0
  const color = n >= 80 ? 'bg-accent-green' : n >= 50 ? 'bg-accent-amber' : 'bg-accent-red'
  const textColor = n >= 80 ? 'text-accent-green' : n >= 50 ? 'text-accent-amber' : 'text-accent-red'
  return (
    <div className="flex items-center gap-2 min-w-28">
      <div className="flex-1 h-1.5 bg-bg-elevated rounded-full overflow-hidden">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${n}%` }} />
      </div>
      <span className={`font-mono text-xs font-bold ${textColor}`}>{n}%</span>
    </div>
  )
}

function StaffDetailPanel({ staffId, staffName, date, onClose }) {
  const { data: calls = [], isLoading } = useStaffCallDetail(staffId, date)
  const [search, setSearch] = useState('')
  const [filterStatus, setFilterStatus] = useState('all')

  const filtered = calls.filter(c => {
    const matchS = !search || c.parties?.name?.toLowerCase().includes(search.toLowerCase())
    const matchF = filterStatus === 'all' || c.status === filterStatus
    return matchS && matchF
  })

  return (
    <div className="card animate-in">
      <div className="flex items-center justify-between p-4 border-b border-bg-border">
        <div>
          <h3 className="font-semibold text-text-primary">{staffName} — Detail</h3>
          <p className="text-xs text-text-muted mt-0.5">{calls.length} calls · {date}</p>
        </div>
        <button onClick={onClose} className="btn-icon text-text-muted">✕</button>
      </div>
      <div className="flex gap-3 p-4 border-b border-bg-border">
        <div className="relative flex-1">
          <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-text-muted" />
          <input className="input pl-8 h-8 text-xs" placeholder="Search party…" value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <select className="input w-auto h-8 text-xs cursor-pointer" value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
          <option value="all">All</option>
          {Object.entries(CALL_STATUS_META).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
      </div>
      <div className="divide-y divide-bg-border/50 max-h-72 overflow-y-auto">
        {isLoading ? (
          <div className="p-6 text-center text-text-muted text-sm">Loading…</div>
        ) : filtered.length === 0 ? (
          <div className="p-6 text-center text-text-muted text-sm">No calls found</div>
        ) : filtered.map(call => {
          const meta = CALL_STATUS_META[call.status] || CALL_STATUS_META.not_called
          return (
            <div key={call.id} className="flex items-start gap-3 px-4 py-3 hover:bg-bg-elevated/50">
              <span className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${meta.dot}`} />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-text-primary">{call.parties?.name}</span>
                  <span className="text-xs text-text-muted">Cat {call.parties?.category}</span>
                </div>
                {call.remark && (
                  <div className="flex items-start gap-1 mt-1">
                    <MessageSquare size={10} className="text-text-muted mt-0.5 shrink-0" />
                    <span className="text-xs text-text-secondary italic">{call.remark}</span>
                  </div>
                )}
              </div>
              <div className="text-right shrink-0">
                <span className={`badge text-[10px] ${meta.bg} ${meta.color} border-current/20`}>{meta.label}</span>
                {call.called_at && <div className="text-xs text-text-muted mt-1">{formatTime(call.called_at)}</div>}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function exportToExcel(calls, date) {
  if (!calls.length) { toast.error('No data to export'); return }
  const rows = calls.map(c => ({
    'Date': c.log_date,
    'Staff': c.profiles?.full_name,
    'Emp Code': c.profiles?.employee_code,
    'Party': c.parties?.name,
    'Mobile': c.parties?.mobile,
    'Category': c.parties?.category,
    'Status': CALL_STATUS_META[c.status]?.label || c.status,
    'Remark': c.remark || '',
    'Called At': c.called_at ? new Date(c.called_at).toLocaleString('en-IN') : '',
  }))
  const ws = XLSX.utils.json_to_sheet(rows)
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Call Logs')
  XLSX.writeFile(wb, `call-tracker-${date}.xlsx`)
  toast.success('Exported!')
}

export default function TrackerPage() {
  const [date, setDate] = useState(getTodayISO())
  const [expandedStaff, setExpandedStaff] = useState(null)
  const [tab, setTab] = useState('summary')

  const { data: summary = [], isLoading, refetch, isFetching } = useDailySummary(date)
  const { data: allCalls = [] } = useAllCallsForDate(date)

  const totals = summary.reduce((acc, s) => ({
    assigned: acc.assigned + (s.total_assigned || 0),
    called: acc.called + (s.total_called || 0),
    interested: acc.interested + (s.interested || 0),
    orders: acc.orders + (s.order_placed || 0),
    callback: acc.callback + (s.callback || 0),
  }), { assigned: 0, called: 0, interested: 0, orders: 0, callback: 0 })

  const overallCoverage = totals.assigned > 0 ? Math.round((totals.called / totals.assigned) * 100) : 0

  return (
    <div className="space-y-5">
      <div className="page-header">
        <div>
          <h1 className="page-title">Call Tracker</h1>
          <p className="page-subtitle">Live team activity monitor</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => exportToExcel(allCalls, date)} className="btn-secondary"><Download size={14} /> Export</button>
          <button onClick={() => refetch()} disabled={isFetching} className="btn-secondary">
            <RefreshCw size={14} className={isFetching ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* Controls */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex items-center gap-2 bg-bg-elevated border border-bg-border rounded-lg px-3 py-2">
          <Calendar size={14} className="text-text-muted" />
          <input type="date" value={date} onChange={e => { setDate(e.target.value); setExpandedStaff(null) }}
            className="bg-transparent text-text-primary text-sm outline-none" />
        </div>
        <div className="flex rounded-lg border border-bg-border overflow-hidden">
          {[['summary', 'Summary'], ['detailed', 'All Calls']].map(([val, label]) => (
            <button key={val} onClick={() => setTab(val)}
              className={`px-4 py-2 text-sm font-medium transition-colors ${tab === val ? 'bg-accent-blue text-white' : 'text-text-muted hover:text-text-primary hover:bg-bg-elevated'}`}>
              {label}
            </button>
          ))}
        </div>
        {date !== getTodayISO() && (
          <button onClick={() => setDate(getTodayISO())} className="text-xs text-accent-blue hover:underline">Today</button>
        )}
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[
          { label: 'Assigned', value: totals.assigned, color: 'text-text-primary' },
          { label: 'Called', value: totals.called, color: 'text-accent-blue' },
          { label: 'Coverage', value: `${overallCoverage}%`, color: overallCoverage >= 80 ? 'text-accent-green' : overallCoverage >= 50 ? 'text-accent-amber' : 'text-accent-red' },
          { label: 'Interested', value: totals.interested, color: 'text-accent-green' },
          { label: 'Orders', value: totals.orders, color: 'text-accent-cyan' },
        ].map(k => (
          <div key={k.label} className="card p-3 text-center">
            <div className={`text-2xl font-bold font-mono ${k.color}`}>{k.value}</div>
            <div className="text-xs text-text-muted mt-1">{k.label}</div>
          </div>
        ))}
      </div>

      {/* Summary tab */}
      {tab === 'summary' && (
        <div className="space-y-3">
          <div className="card overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-bg-border">
              <span className="text-sm font-medium text-text-primary flex items-center gap-2">
                <Users size={15} className="text-text-muted" /> Staff Performance
              </span>
              <div className="flex items-center gap-2 text-xs text-accent-green">
                <span className="live-dot" /> Auto-refresh
              </div>
            </div>
            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>#</th><th>Staff</th><th>Assigned</th><th>Called</th>
                    <th>Coverage</th><th>Interested</th><th>Orders</th>
                    <th>Callback</th><th>No Response</th><th></th>
                  </tr>
                </thead>
                <tbody>
                  {isLoading ? (
                    Array.from({ length: 4 }).map((_, i) => (
                      <tr key={i}>{Array.from({ length: 10 }).map((_, j) => (
                        <td key={j}><div className="h-4 bg-bg-elevated rounded animate-pulse w-12" /></td>
                      ))}</tr>
                    ))
                  ) : summary.length === 0 ? (
                    <tr><td colSpan={10} className="text-center py-10 text-text-muted">No activity for {date}</td></tr>
                  ) : summary.map((s, i) => (
                    <tr key={s.staff_id} className={expandedStaff === s.staff_id ? 'bg-accent-blue/5' : ''}>
                      <td><span className={`font-mono text-xs font-bold ${i === 0 ? 'text-accent-amber' : 'text-text-muted'}`}>#{i + 1}</span></td>
                      <td>
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-full bg-accent-blue/20 text-accent-blue text-xs font-bold flex items-center justify-center">
                            {getInitials(s.staff_name || '')}
                          </div>
                          <div>
                            <div className="text-text-primary font-medium text-sm">{s.staff_name}</div>
                            {s.employee_code && <div className="text-xs text-text-muted font-mono">{s.employee_code}</div>}
                          </div>
                        </div>
                      </td>
                      <td className="font-mono text-sm">{s.total_assigned}</td>
                      <td className="font-mono text-sm text-accent-blue">{s.total_called}</td>
                      <td><CoverageBar pct={s.coverage_pct} /></td>
                      <td className="font-mono text-sm text-accent-green">{s.interested}</td>
                      <td className="font-mono text-sm text-accent-cyan">{s.order_placed}</td>
                      <td className="font-mono text-sm text-accent-amber">{s.callback}</td>
                      <td className="font-mono text-sm text-text-muted">{s.no_response}</td>
                      <td>
                        <button
                          onClick={() => setExpandedStaff(expandedStaff === s.staff_id ? null : s.staff_id)}
                          className={`btn-icon ${expandedStaff === s.staff_id ? 'text-accent-blue' : ''}`}
                        >
                          {expandedStaff === s.staff_id ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {expandedStaff && (() => {
            const s = summary.find(x => x.staff_id === expandedStaff)
            return s ? (
              <StaffDetailPanel staffId={s.staff_id} staffName={s.staff_name} date={date} onClose={() => setExpandedStaff(null)} />
            ) : null
          })()}
        </div>
      )}

      {/* Detailed tab */}
      {tab === 'detailed' && (
        <div className="card overflow-hidden">
          <div className="px-4 py-3 border-b border-bg-border text-sm font-medium text-text-primary">
            All Calls — {allCalls.length} records
          </div>
          <div className="table-wrapper max-h-[60vh] overflow-y-auto">
            <table className="data-table">
              <thead>
                <tr><th>Time</th><th>Staff</th><th>Party</th><th>Mobile</th><th>Cat</th><th>Status</th><th>Remark</th></tr>
              </thead>
              <tbody>
                {allCalls.length === 0 ? (
                  <tr><td colSpan={7} className="text-center py-10 text-text-muted">No calls for {date}</td></tr>
                ) : allCalls.map(c => {
                  const meta = CALL_STATUS_META[c.status] || CALL_STATUS_META.not_called
                  return (
                    <tr key={c.id}>
                      <td className="font-mono text-xs">{c.called_at ? formatTime(c.called_at) : '—'}</td>
                      <td>
                        <div className="text-text-primary text-sm">{c.profiles?.full_name}</div>
                        <div className="text-xs text-text-muted font-mono">{c.profiles?.employee_code}</div>
                      </td>
                      <td className="text-text-primary font-medium text-sm">{c.parties?.name}</td>
                      <td className="font-mono text-xs">{c.parties?.mobile || '—'}</td>
                      <td><span className="badge bg-bg-elevated border-bg-border text-text-muted text-xs">{c.parties?.category}</span></td>
                      <td><span className={`badge ${meta.bg} ${meta.color} border-current/20 text-xs`}>{meta.label}</span></td>
                      <td className="text-xs text-text-secondary max-w-48 truncate">{c.remark || '—'}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
