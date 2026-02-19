import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Clock, Plus, Check, Calendar, AlertCircle, Search, Bell } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/store/authStore'
import { formatDate, getTodayISO } from '@/lib/utils'
import Modal from '@/components/ui/Modal'
import toast from 'react-hot-toast'

function useFollowUps(filter) {
  const { profile, isAdmin } = useAuthStore()
  return useQuery({
    queryKey: ['followups', filter, profile?.id],
    queryFn: async () => {
      let q = supabase
        .from('follow_ups')
        .select('*, parties(name, mobile, category), profiles(full_name)')
        .order('scheduled_date')
      if (!isAdmin()) q = q.eq('staff_id', profile.id)
      if (filter === 'pending') q = q.eq('is_done', false)
      if (filter === 'done') q = q.eq('is_done', true)
      if (filter === 'today') q = q.eq('scheduled_date', getTodayISO()).eq('is_done', false)
      if (filter === 'overdue') q = q.lt('scheduled_date', getTodayISO()).eq('is_done', false)
      const { data, error } = await q
      if (error) throw error
      return data || []
    },
    refetchInterval: 60_000,
  })
}

function useMyParties() {
  const { profile } = useAuthStore()
  return useQuery({
    queryKey: ['my-parties-simple', profile?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from('party_assignments')
        .select('parties(id, name, mobile)')
        .eq('staff_id', profile.id).eq('is_active', true)
      return data?.map(d => d.parties).filter(Boolean) || []
    },
  })
}

function AddFollowUpModal({ open, onClose }) {
  const { profile } = useAuthStore()
  const queryClient = useQueryClient()
  const { data: parties = [] } = useMyParties()
  const [form, setForm] = useState({ party_id: '', scheduled_date: '', note: '' })
  const upd = (k, v) => setForm(p => ({ ...p, [k]: v }))

  const mutation = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from('follow_ups').insert({
        party_id: form.party_id, staff_id: profile.id,
        scheduled_date: form.scheduled_date, note: form.note || null,
      })
      if (error) throw error
    },
    onSuccess: () => {
      toast.success('Follow-up scheduled!')
      queryClient.invalidateQueries({ queryKey: ['followups'] })
      onClose(); setForm({ party_id: '', scheduled_date: '', note: '' })
    },
    onError: (err) => toast.error(err.message),
  })

  return (
    <Modal open={open} onClose={onClose} title="Schedule Follow-up" size="sm">
      <div className="space-y-4">
        <div>
          <label className="input-label">Party *</label>
          <select className="input cursor-pointer" value={form.party_id} onChange={e => upd('party_id', e.target.value)}>
            <option value="">Select party</option>
            {parties.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
        <div>
          <label className="input-label">Date *</label>
          <input type="date" className="input" value={form.scheduled_date}
            min={getTodayISO()} onChange={e => upd('scheduled_date', e.target.value)} />
        </div>
        <div>
          <label className="input-label">Note</label>
          <textarea className="input resize-none h-20 text-sm" value={form.note}
            onChange={e => upd('note', e.target.value)} placeholder="What to follow up on…" />
        </div>
        <div className="flex gap-2">
          <button onClick={onClose} className="btn-secondary flex-1 justify-center">Cancel</button>
          <button onClick={() => mutation.mutate()} disabled={!form.party_id || !form.scheduled_date || mutation.isPending}
            className="btn-primary flex-1 justify-center">
            {mutation.isPending ? 'Saving…' : 'Schedule'}
          </button>
        </div>
      </div>
    </Modal>
  )
}

export default function FollowUpsPage() {
  const queryClient = useQueryClient()
  const [filter, setFilter] = useState('pending')
  const [showAdd, setShowAdd] = useState(false)
  const { data: followups = [], isLoading } = useFollowUps(filter)

  const doneMutation = useMutation({
    mutationFn: async (id) => {
      const { error } = await supabase.from('follow_ups')
        .update({ is_done: true, done_at: new Date().toISOString() }).eq('id', id)
      if (error) throw error
    },
    onSuccess: () => {
      toast.success('Marked done!')
      queryClient.invalidateQueries({ queryKey: ['followups'] })
    },
    onError: (err) => toast.error(err.message),
  })

  const today = getTodayISO()
  const filters = [
    { key: 'pending', label: 'Pending' },
    { key: 'today',   label: 'Today' },
    { key: 'overdue', label: 'Overdue' },
    { key: 'done',    label: 'Done' },
    { key: 'all',     label: 'All' },
  ]

  return (
    <div className="space-y-5">
      <div className="page-header">
        <div>
          <h1 className="page-title">Follow-ups</h1>
          <p className="page-subtitle">{followups.length} items</p>
        </div>
        <button onClick={() => setShowAdd(true)} className="btn-primary"><Plus size={15} /> Schedule</button>
      </div>

      {/* Filter tabs */}
      <div className="flex gap-1 flex-wrap">
        {filters.map(f => (
          <button key={f.key} onClick={() => setFilter(f.key)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${filter === f.key ? 'bg-accent-blue text-white' : 'text-text-muted hover:text-text-primary bg-bg-elevated border border-bg-border'}`}>
            {f.label}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {isLoading ? (
          Array.from({ length: 4 }).map((_, i) => <div key={i} className="card p-4 h-20 animate-pulse" />)
        ) : followups.length === 0 ? (
          <div className="card p-12 text-center">
            <Bell size={28} className="mx-auto text-text-muted mb-3" />
            <p className="text-text-muted text-sm">No follow-ups for this filter</p>
            <button onClick={() => setShowAdd(true)} className="btn-primary mt-3 mx-auto">Schedule One</button>
          </div>
        ) : followups.map(fu => {
          const isOverdue = !fu.is_done && fu.scheduled_date < today
          const isToday = fu.scheduled_date === today
          return (
            <div key={fu.id} className={`card p-4 flex items-start gap-4 transition-colors ${fu.is_done ? 'opacity-60' : ''}`}>
              {/* Status icon */}
              <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                fu.is_done ? 'bg-accent-green/10 border border-accent-green/20' :
                isOverdue ? 'bg-accent-red/10 border border-accent-red/20' :
                isToday ? 'bg-accent-amber/10 border border-accent-amber/20' :
                'bg-bg-elevated border border-bg-border'
              }`}>
                {fu.is_done
                  ? <Check size={16} className="text-accent-green" />
                  : isOverdue ? <AlertCircle size={16} className="text-accent-red" />
                  : <Clock size={16} className={isToday ? 'text-accent-amber' : 'text-text-muted'} />
                }
              </div>

              {/* Content */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-semibold text-text-primary text-sm">{fu.parties?.name}</span>
                  {fu.parties?.category && <span className="badge bg-bg-elevated border-bg-border text-text-muted text-[10px]">Cat {fu.parties.category}</span>}
                  {fu.profiles?.full_name && <span className="text-xs text-text-muted">· {fu.profiles.full_name}</span>}
                </div>
                {fu.note && <p className="text-xs text-text-secondary mt-1">{fu.note}</p>}
                {fu.parties?.mobile && <p className="text-xs text-text-muted font-mono mt-1">{fu.parties.mobile}</p>}
              </div>

              {/* Date + action */}
              <div className="text-right shrink-0">
                <div className={`text-xs font-medium ${
                  fu.is_done ? 'text-accent-green' :
                  isOverdue ? 'text-accent-red' :
                  isToday ? 'text-accent-amber' : 'text-text-secondary'
                }`}>
                  <Calendar size={11} className="inline mr-1" />
                  {isToday && !fu.is_done ? 'Today' : isOverdue ? 'Overdue' : formatDate(fu.scheduled_date)}
                </div>
                {fu.is_done && fu.done_at && (
                  <div className="text-xs text-text-muted mt-1">Done {formatDate(fu.done_at)}</div>
                )}
                {!fu.is_done && (
                  <button onClick={() => doneMutation.mutate(fu.id)} className="btn-success text-xs py-1 px-2 mt-2">
                    <Check size={11} /> Done
                  </button>
                )}
              </div>
            </div>
          )
        })}
      </div>

      <AddFollowUpModal open={showAdd} onClose={() => setShowAdd(false)} />
    </div>
  )
}
