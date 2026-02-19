import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { FileText, Download, Calendar, BarChart3, Phone, TrendingUp } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { getTodayISO, CALL_STATUS_META, formatCurrency } from '@/lib/utils'
import * as XLSX from 'xlsx'
import toast from 'react-hot-toast'

function useReportData(fromDate, toDate) {
  return useQuery({
    queryKey: ['reports', fromDate, toDate],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('call_logs')
        .select('*, parties(name, mobile, category, cities(name)), profiles(full_name, employee_code)')
        .gte('log_date', fromDate)
        .lte('log_date', toDate)
        .order('log_date', { ascending: false })
      if (error) throw error
      return data || []
    },
  })
}

function getFirstDayOfMonth() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`
}

export default function ReportsPage() {
  const [fromDate, setFromDate] = useState(getFirstDayOfMonth())
  const [toDate, setToDate] = useState(getTodayISO())
  const { data: calls = [], isLoading } = useReportData(fromDate, toDate)

  // Aggregations
  const byStaff = {}
  calls.forEach(c => {
    const key = c.staff_id
    if (!byStaff[key]) byStaff[key] = { name: c.profiles?.full_name, code: c.profiles?.employee_code, total: 0, called: 0, interested: 0, orders: 0 }
    byStaff[key].total++
    if (c.status !== 'not_called') byStaff[key].called++
    if (c.status === 'interested') byStaff[key].interested++
    if (c.status === 'order_placed') byStaff[key].orders++
  })
  const staffRows = Object.values(byStaff).sort((a, b) => b.called - a.called)

  const exportCallLogs = () => {
    if (!calls.length) { toast.error('No data'); return }
    const rows = calls.map(c => ({
      Date: c.log_date, Staff: c.profiles?.full_name, 'Emp Code': c.profiles?.employee_code,
      Party: c.parties?.name, Mobile: c.parties?.mobile, City: c.parties?.cities?.name,
      Category: c.parties?.category, Status: CALL_STATUS_META[c.status]?.label || c.status,
      Remark: c.remark || '',
    }))
    const ws = XLSX.utils.json_to_sheet(rows)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Call Logs')
    XLSX.writeFile(wb, `call-report-${fromDate}-to-${toDate}.xlsx`)
    toast.success('Exported!')
  }

  const exportStaffSummary = () => {
    if (!staffRows.length) { toast.error('No data'); return }
    const rows = staffRows.map(s => ({
      Staff: s.name, 'Emp Code': s.code,
      'Total Assigned': s.total, 'Called': s.called,
      'Coverage %': s.total > 0 ? Math.round((s.called / s.total) * 100) : 0,
      'Interested': s.interested, 'Orders': s.orders,
    }))
    const ws = XLSX.utils.json_to_sheet(rows)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Staff Summary')
    XLSX.writeFile(wb, `staff-summary-${fromDate}-to-${toDate}.xlsx`)
    toast.success('Exported!')
  }

  return (
    <div className="space-y-5">
      <div className="page-header">
        <div>
          <h1 className="page-title">Reports</h1>
          <p className="page-subtitle">{calls.length} records in range</p>
        </div>
      </div>

      {/* Date range */}
      <div className="card p-4 flex items-center gap-4 flex-wrap">
        <div className="flex items-center gap-2 bg-bg-elevated border border-bg-border rounded-lg px-3 py-2">
          <Calendar size={14} className="text-text-muted" />
          <span className="text-xs text-text-muted">From</span>
          <input type="date" value={fromDate} onChange={e => setFromDate(e.target.value)}
            className="bg-transparent text-text-primary text-sm outline-none" />
        </div>
        <span className="text-text-muted text-sm">→</span>
        <div className="flex items-center gap-2 bg-bg-elevated border border-bg-border rounded-lg px-3 py-2">
          <Calendar size={14} className="text-text-muted" />
          <span className="text-xs text-text-muted">To</span>
          <input type="date" value={toDate} onChange={e => setToDate(e.target.value)}
            className="bg-transparent text-text-primary text-sm outline-none" />
        </div>
        {/* Quick ranges */}
        {[
          { label: 'Today', from: getTodayISO(), to: getTodayISO() },
          { label: 'This Month', from: getFirstDayOfMonth(), to: getTodayISO() },
        ].map(r => (
          <button key={r.label} onClick={() => { setFromDate(r.from); setToDate(r.to) }}
            className="btn-secondary text-xs py-1.5">
            {r.label}
          </button>
        ))}
      </div>

      {/* Export buttons */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="card p-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-accent-blue/10 border border-accent-blue/20 flex items-center justify-center">
              <Phone size={18} className="text-accent-blue" />
            </div>
            <div>
              <div className="font-semibold text-text-primary text-sm">Call Logs Report</div>
              <div className="text-xs text-text-muted">{calls.length} records · all details + remarks</div>
            </div>
          </div>
          <button onClick={exportCallLogs} disabled={isLoading} className="btn-primary text-xs py-2">
            <Download size={13} /> Export
          </button>
        </div>

        <div className="card p-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-accent-green/10 border border-accent-green/20 flex items-center justify-center">
              <BarChart3 size={18} className="text-accent-green" />
            </div>
            <div>
              <div className="font-semibold text-text-primary text-sm">Staff Summary Report</div>
              <div className="text-xs text-text-muted">{staffRows.length} staff · coverage & performance</div>
            </div>
          </div>
          <button onClick={exportStaffSummary} disabled={isLoading} className="btn-success text-xs py-2">
            <Download size={13} /> Export
          </button>
        </div>
      </div>

      {/* Staff summary table */}
      <div className="card overflow-hidden">
        <div className="px-4 py-3 border-b border-bg-border text-sm font-medium text-text-primary flex items-center gap-2">
          <BarChart3 size={15} className="text-text-muted" /> Staff Performance Summary
        </div>
        <div className="table-wrapper">
          <table className="data-table">
            <thead>
              <tr><th>Staff</th><th>Assigned</th><th>Called</th><th>Coverage</th><th>Interested</th><th>Orders</th></tr>
            </thead>
            <tbody>
              {isLoading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <tr key={i}>{Array.from({ length: 6 }).map((_, j) => (
                    <td key={j}><div className="h-4 bg-bg-elevated rounded animate-pulse w-16" /></td>
                  ))}</tr>
                ))
              ) : staffRows.length === 0 ? (
                <tr><td colSpan={6} className="text-center py-8 text-text-muted">No data for selected range</td></tr>
              ) : staffRows.map((s, i) => {
                const cov = s.total > 0 ? Math.round((s.called / s.total) * 100) : 0
                return (
                  <tr key={i}>
                    <td>
                      <div className="font-medium text-text-primary text-sm">{s.name}</div>
                      {s.code && <div className="text-xs text-text-muted font-mono">{s.code}</div>}
                    </td>
                    <td className="font-mono">{s.total}</td>
                    <td className="font-mono text-accent-blue">{s.called}</td>
                    <td>
                      <div className="flex items-center gap-2">
                        <div className="w-16 h-1.5 bg-bg-elevated rounded-full overflow-hidden">
                          <div className={`h-full rounded-full ${cov >= 80 ? 'bg-accent-green' : cov >= 50 ? 'bg-accent-amber' : 'bg-accent-red'}`}
                            style={{ width: `${cov}%` }} />
                        </div>
                        <span className="font-mono text-xs">{cov}%</span>
                      </div>
                    </td>
                    <td className="font-mono text-accent-green">{s.interested}</td>
                    <td className="font-mono text-accent-cyan">{s.orders}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
