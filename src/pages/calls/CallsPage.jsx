import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  CheckCircle, Clock, ChevronRight, X,
  Search, RefreshCw, ChevronLeft, Phone
} from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/store/authStore'
import { getTodayISO, formatDate, CALL_STATUS_META } from '@/lib/utils'
import toast from 'react-hot-toast'

function getMonthRange() {
  const now = new Date()
  const from = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`
  return { from, to: getTodayISO() }
}

function useAssignedParties() {
  const { profile } = useAuthStore()
  return useQuery({
    queryKey: ['assigned-parties', profile?.id],
    enabled: !!profile?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('party_assignments')
        .select('party_id, parties(id, name, mobile, route, category)')
        .eq('staff_id', profile.id)
        .eq('is_active', true)
      if (error) throw error
      return data?.map(a => a.parties).filter(Boolean) || []
    },
  })
}

function useTodayCallLogs() {
  const { profile } = useAuthStore()
  const today = getTodayISO()
  return useQuery({
    queryKey: ['today-calls', profile?.id, today],
    enabled: !!profile?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('call_logs').select('*')
        .eq('staff_id', profile.id).eq('log_date', today)
      if (error) throw error
      const map = {}
      data?.forEach(c => { map[c.party_id] = c })
      return map
    },
    refetchInterval: 15_000,
  })
}

function usePartySales(partyIds) {
  const { from, to } = getMonthRange()
  return useQuery({
    queryKey: ['party-sales-month', partyIds?.join(','), from],
    enabled: !!partyIds?.length,
    queryFn: async () => {
      const { data } = await supabase
        .from('sales_data').select('party_id, tax_paid_value, bill_date')
        .in('party_id', partyIds).gte('bill_date', from).lte('bill_date', to)
      const map = {}
      data?.forEach(row => {
        if (!map[row.party_id]) map[row.party_id] = { total: 0, lastDate: null }
        map[row.party_id].total += parseFloat(row.tax_paid_value) || 0
        if (!map[row.party_id].lastDate || row.bill_date > map[row.party_id].lastDate)
          map[row.party_id].lastDate = row.bill_date
      })
      return map
    },
  })
}

function useRemarks() {
  return useQuery({
    queryKey: ['remarks-master'],
    queryFn: async () => {
      const { data } = await supabase
        .from('remarks_master').select('id, text')
        .eq('is_active', true).order('sort_order')
      // dedupe by text just in case
      const seen = new Set()
      return (data || []).filter(r => {
        if (seen.has(r.text)) return false
        seen.add(r.text); return true
      })
    },
  })
}

const STATUSES = [
  { key: 'interested',     label: 'Interested',     emoji: '😊', color: 'border-accent-green text-accent-green bg-accent-green/10' },
  { key: 'order_placed',   label: 'Order Placed',   emoji: '🛒', color: 'border-accent-cyan text-accent-cyan bg-accent-cyan/10' },
  { key: 'callback',       label: 'Call Back',      emoji: '🔔', color: 'border-accent-amber text-accent-amber bg-accent-amber/10' },
  { key: 'not_interested', label: 'Not Interested', emoji: '👎', color: 'border-accent-red text-accent-red bg-accent-red/10' },
  { key: 'no_response',    label: 'No Response',    emoji: '📵', color: 'border-bg-border text-text-muted bg-bg-elevated' },
  { key: 'busy',           label: 'Busy',           emoji: '⏳', color: 'border-accent-purple text-accent-purple bg-accent-purple/10' },
]

// ── 3-Step Call Popup ─────────────────────────────────────────
function CallPopup({ party, existingLog, salesData, onClose, onSave }) {
  const { data: remarks = [] } = useRemarks()
  const [step, setStep] = useState(1)
  const [status, setStatus] = useState(existingLog?.status || '')
  const [remark, setRemark] = useState(existingLog?.remark || '')
  const [customRemark, setCustomRemark] = useState('')
  const [saving, setSaving] = useState(false)

  const finalRemark = customRemark.trim() || remark

  const handleSave = async () => {
    setSaving(true)
    await onSave({ status, remark: finalRemark })
    setSaving(false)
  }

  const stepTitles = ['Select Status', 'Add Remark', 'Confirm & Save']

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.8)' }}
      onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="bg-bg-secondary border border-bg-border rounded-2xl w-full max-w-md shadow-2xl">

        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-bg-border">
          <div className="flex items-center gap-3">
            {step > 1 && (
              <button onClick={() => setStep(s => s - 1)} className="btn-icon">
                <ChevronLeft size={16} />
              </button>
            )}
            <div>
              <h3 className="font-bold text-text-primary">{party.name}</h3>
              <p className="text-xs text-text-muted mt-0.5">
                {party.route && `📍 ${party.route}`}
                {salesData?.total > 0 && ` · ₹${(salesData.total/1000).toFixed(1)}k this month`}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="btn-icon"><X size={16} /></button>
        </div>

        {/* Step indicator */}
        <div className="flex items-center gap-2 px-5 pt-4">
          {[1,2,3].map(n => (
            <div key={n} className="flex items-center gap-2 flex-1">
              <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 transition-all ${
                step === n ? 'bg-accent-blue text-white' :
                step > n  ? 'bg-accent-green text-white' :
                'bg-bg-elevated text-text-muted border border-bg-border'
              }`}>
                {step > n ? <CheckCircle size={14} /> : n}
              </div>
              <span className={`text-xs truncate ${step === n ? 'text-text-primary font-medium' : 'text-text-muted'}`}>
                {stepTitles[n-1]}
              </span>
              {n < 3 && <div className="h-px flex-1 bg-bg-border" />}
            </div>
          ))}
        </div>

        {/* Step content */}
        <div className="p-5">

          {/* STEP 1 — Status */}
          {step === 1 && (
            <div className="space-y-3">
              <p className="text-sm text-text-muted mb-4">How did the call go?</p>
              <div className="grid grid-cols-2 gap-2.5">
                {STATUSES.map(s => (
                  <button key={s.key}
                    onClick={() => { setStatus(s.key); setStep(2) }}
                    className={`flex items-center gap-3 px-4 py-3.5 rounded-xl border-2 text-sm font-semibold transition-all hover:scale-[1.02] active:scale-[0.98] ${
                      status === s.key ? s.color + ' ring-2 ring-offset-2 ring-offset-bg-secondary ring-current' : 'border-bg-border text-text-secondary bg-bg-elevated hover:border-bg-border/60'
                    }`}>
                    <span className="text-lg">{s.emoji}</span>
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* STEP 2 — Remark */}
          {step === 2 && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 p-3 bg-bg-elevated rounded-lg border border-bg-border">
                <span className="text-lg">{STATUSES.find(s => s.key === status)?.emoji}</span>
                <span className={`text-sm font-semibold ${STATUSES.find(s => s.key === status)?.color.split(' ')[1]}`}>
                  {STATUSES.find(s => s.key === status)?.label}
                </span>
              </div>

              {remarks.length > 0 && (
                <div>
                  <p className="text-xs text-text-muted mb-2 font-medium">Quick Remarks</p>
                  <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto">
                    {remarks.map(r => (
                      <button key={r.id}
                        onClick={() => { setRemark(r.text); setCustomRemark('') }}
                        className={`px-3 py-1.5 rounded-lg border text-xs transition-all ${
                          remark === r.text && !customRemark
                            ? 'bg-accent-blue/10 text-accent-blue border-accent-blue/30'
                            : 'bg-bg-elevated border-bg-border text-text-muted hover:text-text-primary'
                        }`}>
                        {r.text}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <p className="text-xs text-text-muted mb-2 font-medium">Or type custom remark</p>
                <textarea className="input resize-none h-20 text-sm w-full"
                  placeholder="Type your own remark…"
                  value={customRemark}
                  onChange={e => { setCustomRemark(e.target.value); setRemark('') }} />
              </div>

              <div className="flex gap-2 pt-1">
                <button onClick={() => setStep(3)}
                  className="btn-primary flex-1 justify-center">
                  Continue <ChevronRight size={14} />
                </button>
              </div>
            </div>
          )}

          {/* STEP 3 — Confirm */}
          {step === 3 && (
            <div className="space-y-4">
              <p className="text-sm text-text-muted mb-2">Confirm and save this call log:</p>

              <div className="space-y-2 p-4 bg-bg-elevated rounded-xl border border-bg-border">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-text-muted">Party</span>
                  <span className="font-semibold text-text-primary">{party.name}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-text-muted">Status</span>
                  <span className={`font-semibold flex items-center gap-1 ${STATUSES.find(s => s.key === status)?.color.split(' ')[1]}`}>
                    {STATUSES.find(s => s.key === status)?.emoji} {STATUSES.find(s => s.key === status)?.label}
                  </span>
                </div>
                {finalRemark && (
                  <div className="flex items-start justify-between text-sm gap-4">
                    <span className="text-text-muted shrink-0">Remark</span>
                    <span className="text-text-secondary text-right italic">"{finalRemark}"</span>
                  </div>
                )}
              </div>

              <div className="flex gap-2">
                <button onClick={onClose} className="btn-secondary flex-1 justify-center">Cancel</button>
                <button onClick={handleSave} disabled={saving}
                  className="btn-primary flex-1 justify-center">
                  {saving ? 'Saving…' : '✓ Save Call'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// ── Party Row ─────────────────────────────────────────────────
function PartyRow({ party, callLog, salesData, onClick }) {
  const meta = callLog ? (CALL_STATUS_META[callLog.status] || {}) : null
  return (
    <div onClick={() => onClick(party)}
      className="flex items-center gap-4 px-4 py-3.5 hover:bg-bg-elevated/60 cursor-pointer transition-colors border-b border-bg-border/40 last:border-0">
      <div className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold shrink-0 ${
        callLog ? 'bg-accent-green/15 text-accent-green border border-accent-green/20'
                : 'bg-bg-elevated border border-bg-border text-text-muted'
      }`}>
        {party.name.charAt(0).toUpperCase()}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-text-primary text-sm truncate">{party.name}</span>
          {party.category && (
            <span className="badge bg-bg-elevated border-bg-border text-text-muted text-[10px] shrink-0">
              Cat {party.category}
            </span>
          )}
        </div>
        <div className="flex items-center gap-3 mt-0.5 flex-wrap">
          {party.route && <span className="text-xs text-text-muted">📍 {party.route}</span>}
          {salesData?.total > 0 && (
            <span className="text-xs text-accent-green font-medium">
              ₹{(salesData.total/1000).toFixed(1)}k this month
            </span>
          )}
          {callLog?.remark && (
            <span className="text-xs text-text-secondary italic truncate max-w-40">
              "{callLog.remark}"
            </span>
          )}
        </div>
      </div>
      <div className="shrink-0">
        {callLog
          ? <span className={`badge text-xs ${meta?.bg} ${meta?.color}`}>{meta?.label}</span>
          : <ChevronRight size={16} className="text-text-muted" />
        }
      </div>
    </div>
  )
}

// ── Main Page ─────────────────────────────────────────────────
export default function CallsPage() {
  const { profile } = useAuthStore()
  const queryClient = useQueryClient()
  const [activeParty, setActiveParty] = useState(null)
  const [search, setSearch] = useState('')
  const [tab, setTab] = useState('pending')

  const { data: parties = [], isLoading: partiesLoading, refetch } = useAssignedParties()
  const { data: callMap = {}, isLoading: callsLoading } = useTodayCallLogs()
  const partyIds = parties.map(p => p.id).filter(Boolean)
  const { data: salesMap = {} } = usePartySales(partyIds)

  const pending = parties.filter(p => !callMap[p.id])
  const called  = parties.filter(p =>  callMap[p.id])

  const filtered = (tab === 'pending' ? pending : called).filter(p =>
    !search ||
    p.name.toLowerCase().includes(search.toLowerCase()) ||
    p.route?.toLowerCase().includes(search.toLowerCase())
  )

  const saveMutation = useMutation({
    mutationFn: async ({ party, status, remark }) => {
      const existing = callMap[party.id]
      if (existing) {
        const { error } = await supabase.from('call_logs')
          .update({ status, remark: remark || null, called_at: new Date().toISOString() })
          .eq('id', existing.id)
        if (error) throw error
      } else {
        const { error } = await supabase.from('call_logs').insert({
          staff_id: profile.id, party_id: party.id,
          log_date: getTodayISO(), status,
          remark: remark || null,
          called_at: new Date().toISOString(),
        })
        if (error) throw error
      }
    },
    onSuccess: () => {
      toast.success('Call saved!')
      // Invalidate with prefix to match all today-calls queries
      queryClient.invalidateQueries({ queryKey: ['today-calls'] })
      queryClient.invalidateQueries({ queryKey: ['my-progress'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard-today'] })
      setActiveParty(null)
      // Auto-switch to called tab after saving
      setTab('called')
    },
    onError: err => toast.error(err.message),
  })

  const isLoading = partiesLoading || callsLoading

  return (
    <div className="space-y-4 max-w-2xl mx-auto">
      <div className="page-header">
        <div>
          <h1 className="page-title">My Calls</h1>
          <p className="page-subtitle">{formatDate(getTodayISO())} · {called.length}/{parties.length} called</p>
        </div>
        <button onClick={() => refetch()} className="btn-secondary"><RefreshCw size={14} /></button>
      </div>

      {/* Progress bar */}
      {parties.length > 0 && (
        <div className="card p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-text-primary">Today's Progress</span>
            <span className="text-sm font-bold text-accent-green">{called.length}/{parties.length}</span>
          </div>
          <div className="h-2 bg-bg-elevated rounded-full overflow-hidden">
            <div className="h-full bg-accent-green rounded-full transition-all duration-700"
              style={{ width: `${parties.length > 0 ? (called.length/parties.length)*100 : 0}%` }} />
          </div>
          <div className="flex justify-between text-xs text-text-muted mt-1.5">
            <span>{pending.length} remaining</span>
            <span>{parties.length > 0 ? Math.round((called.length/parties.length)*100) : 0}% done</span>
          </div>
        </div>
      )}

      {/* Tabs + Search */}
      <div className="flex items-center gap-3">
        <div className="flex rounded-lg border border-bg-border overflow-hidden">
          <button onClick={() => setTab('pending')}
            className={`px-4 py-2 text-sm font-medium flex items-center gap-2 transition-colors ${
              tab === 'pending' ? 'bg-accent-blue text-white' : 'text-text-muted hover:text-text-primary bg-bg-elevated'
            }`}>
            <Clock size={14} /> Pending
            <span className={`text-xs font-bold rounded-full px-1.5 ${tab === 'pending' ? 'bg-white/20' : 'bg-bg-border'}`}>
              {pending.length}
            </span>
          </button>
          <button onClick={() => setTab('called')}
            className={`px-4 py-2 text-sm font-medium flex items-center gap-2 transition-colors ${
              tab === 'called' ? 'bg-accent-green text-white' : 'text-text-muted hover:text-text-primary bg-bg-elevated'
            }`}>
            <CheckCircle size={14} /> Called
            <span className={`text-xs font-bold rounded-full px-1.5 ${tab === 'called' ? 'bg-white/20' : 'bg-bg-border'}`}>
              {called.length}
            </span>
          </button>
        </div>
        <div className="relative flex-1">
          <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-text-muted" />
          <input className="input pl-8 h-9 text-sm" placeholder="Search party or route…"
            value={search} onChange={e => setSearch(e.target.value)} />
        </div>
      </div>

      {/* Party list */}
      <div className="card overflow-hidden">
        {isLoading ? (
          Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex items-center gap-4 px-4 py-3.5 border-b border-bg-border/40">
              <div className="w-10 h-10 rounded-full bg-bg-elevated animate-pulse" />
              <div className="flex-1 space-y-2">
                <div className="h-4 bg-bg-elevated rounded animate-pulse w-40" />
                <div className="h-3 bg-bg-elevated rounded animate-pulse w-24" />
              </div>
            </div>
          ))
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center">
            {tab === 'pending' ? (
              <><CheckCircle size={28} className="mx-auto text-accent-green mb-3" />
              <p className="text-text-muted text-sm font-medium">All calls done for today! 🎉</p></>
            ) : (
              <><Phone size={28} className="mx-auto text-text-muted mb-3" />
              <p className="text-text-muted text-sm">No calls made yet today</p></>
            )}
          </div>
        ) : filtered.map(party => (
          <PartyRow key={party.id} party={party}
            callLog={callMap[party.id]}
            salesData={salesMap[party.id]}
            onClick={p => { setActiveParty(p); setTab('pending') }} />
        ))}
      </div>

      {/* Popup */}
      {activeParty && (
        <CallPopup
          party={activeParty}
          existingLog={callMap[activeParty.id]}
          salesData={salesMap[activeParty.id]}
          onClose={() => setActiveParty(null)}
          onSave={({ status, remark }) =>
            saveMutation.mutateAsync({ party: activeParty, status, remark })
          }
        />
      )}
    </div>
  )
}