import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Plus, Search, Edit2, RefreshCw, X, Check,
  UserPlus, Link, Users, Zap, Trash2
} from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { getInitials, ROLE_META } from '@/lib/utils'
import Modal from '@/components/ui/Modal'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import toast from 'react-hot-toast'

function useStaff(search) {
  return useQuery({
    queryKey: ['staff', search],
    queryFn: async () => {
      let query = supabase.from('profiles').select('*').order('full_name')
      if (search) query = query.ilike('full_name', `%${search}%`)
      const { data, error } = await query
      if (error) throw error
      return data || []
    },
  })
}

function useAllParties() {
  return useQuery({
    queryKey: ['all-parties-staff'],
    queryFn: async () => {
      const { data } = await supabase
        .from('parties').select('id, name, category, route, salesman')
        .eq('is_active', true).order('name')
      return data || []
    },
  })
}

function useStaffAssignments(staffId) {
  return useQuery({
    queryKey: ['assignments', staffId],
    enabled: !!staffId,
    queryFn: async () => {
      const { data } = await supabase
        .from('party_assignments')
        .select('*, parties(id, name, category, route, salesman)')
        .eq('staff_id', staffId).eq('is_active', true)
      return data || []
    },
  })
}

// ── Staff Form ────────────────────────────────────────────────
function StaffForm({ initial, onSave, onClose, loading, allStaff }) {
  const isEdit = !!initial?.id
  const [form, setForm] = useState({
    full_name: '', email: '', phone: '', role: 'staff',
    employee_code: '', team_leader_id: '', is_active: true, password: '',
    ...initial,
  })
  const upd = (k, v) => setForm(p => ({ ...p, [k]: v }))
  const teamLeaders = allStaff?.filter(s =>
    ['team_leader', 'admin', 'super_admin'].includes(s.role)
  ) || []

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2">
          <label className="input-label">Full Name *</label>
          <input className="input" value={form.full_name}
            onChange={e => upd('full_name', e.target.value)} placeholder="Full name" />
        </div>
        <div className="col-span-2">
          <label className="input-label">
            Email * {isEdit && <span className="text-text-muted text-xs">(cannot change)</span>}
          </label>
          <input type="email" className="input" value={form.email}
            onChange={e => upd('email', e.target.value)}
            placeholder="staff@company.com" disabled={isEdit} />
        </div>
        {!isEdit && (
          <div className="col-span-2">
            <label className="input-label">Password *</label>
            <input type="password" className="input" value={form.password}
              onChange={e => upd('password', e.target.value)} placeholder="Min 8 characters" />
          </div>
        )}
        <div>
          <label className="input-label">Employee Code</label>
          <input className="input" value={form.employee_code}
            onChange={e => upd('employee_code', e.target.value)} placeholder="EMP001" />
        </div>
        <div>
          <label className="input-label">Phone</label>
          <input className="input" value={form.phone}
            onChange={e => upd('phone', e.target.value)} placeholder="Mobile" />
        </div>
        <div>
          <label className="input-label">Role</label>
          <select className="input cursor-pointer" value={form.role}
            onChange={e => upd('role', e.target.value)}>
            {Object.entries(ROLE_META).map(([k, v]) =>
              <option key={k} value={k}>{v.label}</option>
            )}
          </select>
        </div>
        <div>
          <label className="input-label">Team Leader</label>
          <select className="input cursor-pointer" value={form.team_leader_id}
            onChange={e => upd('team_leader_id', e.target.value)}>
            <option value="">None</option>
            {teamLeaders.map(tl =>
              <option key={tl.id} value={tl.id}>{tl.full_name}</option>
            )}
          </select>
        </div>
        <div className="col-span-2 flex items-center gap-2">
          <div onClick={() => upd('is_active', !form.is_active)}
            className={`w-10 h-5 rounded-full transition-colors relative cursor-pointer ${form.is_active ? 'bg-accent-green' : 'bg-bg-border'}`}>
            <div className={`absolute top-0.5 w-4 h-4 bg-white rounded-full transition-all ${form.is_active ? 'left-5' : 'left-0.5'}`} />
          </div>
          <span className="text-sm text-text-secondary">
            {form.is_active ? 'Active' : 'Inactive'}
          </span>
        </div>
      </div>
      {!isEdit && (
        <div className="p-3 bg-accent-amber/10 border border-accent-amber/20 rounded-lg text-xs text-accent-amber">
          ⚠ Staff can login immediately. Go to Supabase Auth to confirm email if needed.
        </div>
      )}
      <div className="flex gap-2 pt-1">
        <button onClick={onClose} className="btn-secondary flex-1 justify-center">Cancel</button>
        <button
          onClick={() => onSave(form)}
          disabled={loading || !form.full_name || !form.email || (!isEdit && !form.password)}
          className="btn-primary flex-1 justify-center">
          {loading ? 'Saving…' : isEdit ? 'Update' : 'Create Staff'}
        </button>
      </div>
    </div>
  )
}

// ── Assign Parties Modal ──────────────────────────────────────
function AssignPartiesModal({ open, staff, onClose }) {
  const queryClient = useQueryClient()
  const { data: allParties = [] } = useAllParties()
  const { data: assignments = [], isLoading: assignLoading } = useStaffAssignments(staff?.id)
  const [tab, setTab] = useState('salesman') // 'salesman' | 'manual'
  const [search, setSearch] = useState('')
  const [saving, setSaving] = useState(false)

  // All unique salesman names from parties
  const allSalesmanNames = [...new Set(
    allParties.map(p => p.salesman).filter(Boolean).sort()
  )]

  // Salesman names currently linked to this staff
  const linkedSalesmen = staff?.salesman_names || []

  // Assigned party IDs
  const assignedIds = new Set(assignments.map(a => a.party_id))

  // ── Salesman linking ──
  const toggleSalesman = async (name) => {
    setSaving(true)
    try {
      const current = staff.salesman_names || []
      const isLinked = current.includes(name)
      const updated = isLinked
        ? current.filter(n => n !== name)
        : [...current, name]

      // Update profile
      const { error } = await supabase.from('profiles')
        .update({ salesman_names: updated }).eq('id', staff.id)
      if (error) throw error

      // Auto-assign/unassign parties for this salesman
      const matchingParties = allParties.filter(p => p.salesman === name)

      if (!isLinked) {
        // Link: insert party_assignments for all matching parties not yet assigned
        const toInsert = matchingParties
          .filter(p => !assignedIds.has(p.id))
          .map(p => ({
            party_id: p.id,
            staff_id: staff.id,
            assignment_type: 'fixed',
            is_active: true,
          }))
        if (toInsert.length) {
          const { error: ae } = await supabase
            .from('party_assignments').insert(toInsert)
          if (ae) throw ae
        }
        toast.success(`Linked "${name}" — ${matchingParties.length} parties assigned`)
      } else {
        // Unlink: deactivate assignments for parties belonging to this salesman
        // but only if not covered by another linked salesman
        const otherLinked = updated // already removed 'name'
        const partyIdsToRemove = matchingParties
          .filter(p => !otherLinked.includes(p.salesman))
          .map(p => p.id)
        if (partyIdsToRemove.length) {
          await supabase.from('party_assignments')
            .update({ is_active: false })
            .eq('staff_id', staff.id)
            .in('party_id', partyIdsToRemove)
        }
        toast.success(`Unlinked "${name}" — ${partyIdsToRemove.length} parties removed`)
      }

      // Update local staff object so UI reflects immediately
      staff.salesman_names = updated
      queryClient.invalidateQueries({ queryKey: ['assignments', staff.id] })
      queryClient.invalidateQueries({ queryKey: ['staff'] })
    } catch (err) {
      toast.error(err.message)
    } finally { setSaving(false) }
  }

  // ── Manual assignment ──
  const assignManual = async (partyId) => {
    setSaving(true)
    try {
      const { error } = await supabase.from('party_assignments').insert({
        party_id: partyId, staff_id: staff.id,
        assignment_type: 'fixed', is_active: true,
      })
      if (error) throw error
      toast.success('Party assigned!')
      queryClient.invalidateQueries({ queryKey: ['assignments', staff.id] })
    } catch (err) { toast.error(err.message) }
    finally { setSaving(false) }
  }

  const unassign = async (assignmentId) => {
    const { error } = await supabase.from('party_assignments')
      .update({ is_active: false }).eq('id', assignmentId)
    if (!error) {
      queryClient.invalidateQueries({ queryKey: ['assignments', staff.id] })
      toast.success('Removed')
    }
  }

  const unassignAll = async () => {
    setSaving(true)
    try {
      await supabase.from('party_assignments')
        .update({ is_active: false }).eq('staff_id', staff.id)
      await supabase.from('profiles')
        .update({ salesman_names: [] }).eq('id', staff.id)
      staff.salesman_names = []
      toast.success('All assignments cleared')
      queryClient.invalidateQueries({ queryKey: ['assignments', staff.id] })
      queryClient.invalidateQueries({ queryKey: ['staff'] })
    } catch (err) { toast.error(err.message) }
    finally { setSaving(false) }
  }

  const availableManual = allParties.filter(p =>
    !assignedIds.has(p.id) &&
    (!search || p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.salesman?.toLowerCase().includes(search.toLowerCase()))
  )

  const filteredSalesmen = allSalesmanNames.filter(n =>
    !search || n.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <Modal open={open} onClose={onClose}
      title={`Assign Parties — ${staff?.full_name}`}
      subtitle={`${assignments.length} parties assigned · ${linkedSalesmen.length} salesmen linked`}
      size="xl">

      {/* Tab switcher */}
      <div className="flex items-center gap-1 p-1 bg-bg-elevated rounded-lg border border-bg-border mb-4">
        <button onClick={() => { setTab('salesman'); setSearch('') }}
          className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-md text-sm font-medium transition-all ${
            tab === 'salesman' ? 'bg-accent-blue text-white shadow' : 'text-text-muted hover:text-text-primary'
          }`}>
          <Zap size={14} /> Link by Salesman
        </button>
        <button onClick={() => { setTab('manual'); setSearch('') }}
          className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-md text-sm font-medium transition-all ${
            tab === 'manual' ? 'bg-accent-blue text-white shadow' : 'text-text-muted hover:text-text-primary'
          }`}>
          <Users size={14} /> Manual Select
        </button>
      </div>

      <div className="relative mb-3">
        <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-text-muted" />
        <input className="input pl-8 h-8 text-xs w-full"
          placeholder={tab === 'salesman' ? 'Search salesman name…' : 'Search party or salesman…'}
          value={search} onChange={e => setSearch(e.target.value)} />
      </div>

      {/* ── SALESMAN TAB ── */}
      {tab === 'salesman' && (
        <div className="grid grid-cols-2 gap-4">
          {/* Left: all salesman names */}
          <div>
            <div className="text-xs font-semibold text-text-muted uppercase tracking-wider mb-2">
              Available Salesmen ({filteredSalesmen.length})
            </div>
            <div className="overflow-y-auto max-h-72 space-y-1.5 pr-1">
              {filteredSalesmen.length === 0 ? (
                <p className="text-xs text-text-muted text-center py-6">No salesmen found in parties</p>
              ) : filteredSalesmen.map(name => {
                const isLinked = linkedSalesmen.includes(name)
                const count = allParties.filter(p => p.salesman === name).length
                return (
                  <div key={name}
                    className={`flex items-center justify-between px-3 py-2.5 rounded-lg border transition-all cursor-pointer ${
                      isLinked
                        ? 'bg-accent-blue/10 border-accent-blue/30 text-accent-blue'
                        : 'bg-bg-elevated border-bg-border hover:border-bg-border/80'
                    }`}
                    onClick={() => !saving && toggleSalesman(name)}>
                    <div>
                      <div className="text-sm font-medium">{name}</div>
                      <div className="text-xs opacity-60">{count} parties</div>
                    </div>
                    <div className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-all ${
                      isLinked ? 'bg-accent-blue border-accent-blue' : 'border-bg-border'
                    }`}>
                      {isLinked && <Check size={11} className="text-white" />}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Right: linked salesmen summary */}
          <div>
            <div className="text-xs font-semibold text-text-muted uppercase tracking-wider mb-2">
              Linked Salesmen ({linkedSalesmen.length})
            </div>
            {linkedSalesmen.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-40 text-center">
                <Zap size={20} className="text-text-muted mb-2" />
                <p className="text-xs text-text-muted">Click a salesman to auto-assign all their parties</p>
              </div>
            ) : (
              <div className="space-y-1.5">
                {linkedSalesmen.map(name => {
                  const count = allParties.filter(p => p.salesman === name).length
                  return (
                    <div key={name}
                      className="flex items-center justify-between px-3 py-2.5 rounded-lg bg-accent-green/10 border border-accent-green/20">
                      <div>
                        <div className="text-sm font-medium text-accent-green">{name}</div>
                        <div className="text-xs text-accent-green/60">{count} parties</div>
                      </div>
                      <button onClick={() => !saving && toggleSalesman(name)}
                        className="btn-icon hover:text-accent-red">
                        <X size={13} />
                      </button>
                    </div>
                  )
                })}
                <div className="pt-2 border-t border-bg-border mt-2 text-xs text-text-muted">
                  Total: <span className="font-semibold text-text-primary">{assignments.length} parties</span> assigned
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── MANUAL TAB ── */}
      {tab === 'manual' && (
        <div className="grid grid-cols-2 gap-4">
          {/* Available */}
          <div>
            <div className="text-xs font-semibold text-text-muted uppercase tracking-wider mb-2">
              Available ({availableManual.length})
            </div>
            <div className="overflow-y-auto max-h-72 space-y-1 pr-1">
              {availableManual.length === 0 ? (
                <p className="text-xs text-text-muted text-center py-6">All parties assigned</p>
              ) : availableManual.map(p => (
                <div key={p.id}
                  className="flex items-center justify-between px-3 py-2 rounded-lg hover:bg-bg-elevated group cursor-default border border-transparent hover:border-bg-border">
                  <div className="min-w-0">
                    <div className="text-sm text-text-primary truncate">{p.name}</div>
                    <div className="text-xs text-text-muted">
                      {p.salesman && <span className="text-accent-blue">{p.salesman}</span>}
                      {p.route && <span> · {p.route}</span>}
                      <span> · Cat {p.category}</span>
                    </div>
                  </div>
                  <button onClick={() => assignManual(p.id)} disabled={saving}
                    className="opacity-0 group-hover:opacity-100 shrink-0 ml-2 text-xs px-2 py-1 rounded bg-accent-blue/10 text-accent-blue border border-accent-blue/20 hover:bg-accent-blue/20 transition-all">
                    <Plus size={11} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Assigned */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <div className="text-xs font-semibold text-text-muted uppercase tracking-wider">
                Assigned ({assignments.length})
              </div>
              {assignments.length > 0 && (
                <button onClick={unassignAll} disabled={saving}
                  className="text-xs text-accent-red hover:underline flex items-center gap-1">
                  <Trash2 size={10} /> Clear all
                </button>
              )}
            </div>
            <div className="overflow-y-auto max-h-72 space-y-1 pr-1">
              {assignLoading ? (
                <div className="text-xs text-text-muted text-center py-6">Loading…</div>
              ) : assignments.length === 0 ? (
                <p className="text-xs text-text-muted text-center py-6">None assigned yet</p>
              ) : assignments.map(a => (
                <div key={a.id}
                  className="flex items-center justify-between px-3 py-2 rounded-lg bg-bg-elevated border border-bg-border">
                  <div className="min-w-0">
                    <div className="text-sm text-text-primary truncate">{a.parties?.name}</div>
                    <div className="text-xs text-text-muted">
                      {a.parties?.salesman && <span className="text-accent-blue">{a.parties.salesman}</span>}
                      {a.parties?.route && <span> · {a.parties.route}</span>}
                    </div>
                  </div>
                  <button onClick={() => unassign(a.id)}
                    className="shrink-0 ml-2 btn-icon hover:text-accent-red">
                    <X size={13} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </Modal>
  )
}

// ── Main Page ─────────────────────────────────────────────────
export default function StaffPage() {
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editStaff, setEditStaff] = useState(null)
  const [assignStaff, setAssignStaff] = useState(null)
  const [deactivate, setDeactivate] = useState(null)

  const { data: staff = [], isLoading, refetch } = useStaff(search)

  const createMutation = useMutation({
    mutationFn: async (form) => {
      const { data, error } = await supabase.auth.signUp({
        email: form.email, password: form.password,
        options: { data: { full_name: form.full_name } }
      })
      if (error) throw error
      if (data.user) {
        const { error: pe } = await supabase.from('profiles').upsert({
          id: data.user.id, email: form.email,
          full_name: form.full_name, role: form.role,
          employee_code: form.employee_code || null,
          phone: form.phone || null,
          team_leader_id: form.team_leader_id || null,
          is_active: form.is_active,
          salesman_names: [],
        })
        if (pe) throw pe
      }
    },
    onSuccess: () => {
      toast.success('Staff created!')
      queryClient.invalidateQueries({ queryKey: ['staff'] })
      setShowForm(false)
    },
    onError: (err) => toast.error(err.message),
  })

  const updateMutation = useMutation({
    mutationFn: async (form) => {
      const { error } = await supabase.from('profiles').update({
        full_name: form.full_name, role: form.role,
        employee_code: form.employee_code || null,
        phone: form.phone || null,
        team_leader_id: form.team_leader_id || null,
        is_active: form.is_active,
      }).eq('id', editStaff.id)
      if (error) throw error
    },
    onSuccess: () => {
      toast.success('Staff updated!')
      queryClient.invalidateQueries({ queryKey: ['staff'] })
      setShowForm(false); setEditStaff(null)
    },
    onError: (err) => toast.error(err.message),
  })

  const deactivateMutation = useMutation({
    mutationFn: async (id) => {
      const { error } = await supabase.from('profiles')
        .update({ is_active: false }).eq('id', id)
      if (error) throw error
    },
    onSuccess: () => {
      toast.success('Staff deactivated')
      queryClient.invalidateQueries({ queryKey: ['staff'] })
      setDeactivate(null)
    },
    onError: (err) => toast.error(err.message),
  })

  const handleSave = (form) =>
    editStaff?.id ? updateMutation.mutate(form) : createMutation.mutate(form)

  return (
    <div className="space-y-5">
      <div className="page-header">
        <div>
          <h1 className="page-title">Staff Management</h1>
          <p className="page-subtitle">{staff.length} members</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => refetch()} className="btn-secondary">
            <RefreshCw size={14} />
          </button>
          <button onClick={() => { setEditStaff(null); setShowForm(true) }} className="btn-primary">
            <UserPlus size={15} /> Add Staff
          </button>
        </div>
      </div>

      <div className="relative max-w-sm">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
        <input className="input pl-9 h-9" placeholder="Search staff name…"
          value={search} onChange={e => setSearch(e.target.value)} />
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="card p-4 animate-pulse h-40" />
          ))}
        </div>
      ) : staff.length === 0 ? (
        <div className="card p-12 text-center">
          <p className="text-text-muted">No staff found</p>
          <button onClick={() => setShowForm(true)} className="btn-primary mt-3 mx-auto">
            Add First Staff
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {staff.map(s => {
            const roleMeta = ROLE_META[s.role] || ROLE_META.staff
            const linkedSalesmen = s.salesman_names || []
            return (
              <div key={s.id} className="card p-4 hover:border-bg-border/80 transition-colors">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm shrink-0 ${
                      s.is_active
                        ? 'bg-accent-blue/20 border border-accent-blue/30 text-accent-blue'
                        : 'bg-bg-elevated border border-bg-border text-text-muted'
                    }`}>
                      {getInitials(s.full_name || '')}
                    </div>
                    <div>
                      <div className="font-semibold text-text-primary text-sm">{s.full_name}</div>
                      <div className={`text-xs ${roleMeta.color}`}>{roleMeta.label}</div>
                    </div>
                  </div>
                  <span className={`badge text-[10px] shrink-0 ${
                    s.is_active
                      ? 'bg-accent-green/10 text-accent-green border-accent-green/20'
                      : 'bg-bg-elevated text-text-muted border-bg-border'
                  }`}>
                    {s.is_active ? <Check size={9} /> : <X size={9} />}
                    {s.is_active ? 'Active' : 'Inactive'}
                  </span>
                </div>

                <div className="space-y-0.5 text-xs text-text-muted mb-2">
                  <div className="truncate">{s.email}</div>
                  {s.employee_code && (
                    <div className="font-mono text-text-secondary">{s.employee_code}</div>
                  )}
                  {s.phone && <div>{s.phone}</div>}
                </div>

                {/* Linked salesmen pills */}
                {linkedSalesmen.length > 0 && (
                  <div className="flex flex-wrap gap-1 mb-3">
                    {linkedSalesmen.map(n => (
                      <span key={n}
                        className="text-[10px] px-1.5 py-0.5 rounded bg-accent-blue/10 text-accent-blue border border-accent-blue/20 truncate max-w-24">
                        {n}
                      </span>
                    ))}
                  </div>
                )}

                <div className="flex gap-2">
                  <button onClick={() => setAssignStaff(s)}
                    className="btn-secondary flex-1 justify-center text-xs py-1.5">
                    <Link size={12} />
                    Assign Parties
                    {linkedSalesmen.length > 0 && (
                      <span className="ml-1 bg-accent-blue/20 text-accent-blue rounded-full px-1.5 text-[10px] font-bold">
                        {linkedSalesmen.length}
                      </span>
                    )}
                  </button>
                  <button onClick={() => { setEditStaff(s); setShowForm(true) }}
                    className="btn-icon hover:text-accent-blue">
                    <Edit2 size={14} />
                  </button>
                  {s.is_active && (
                    <button onClick={() => setDeactivate(s)}
                      className="btn-icon hover:text-accent-red">
                      <X size={14} />
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      <Modal open={showForm}
        onClose={() => { setShowForm(false); setEditStaff(null) }}
        title={editStaff?.id ? 'Edit Staff' : 'Add New Staff'} size="md">
        <StaffForm
          initial={editStaff}
          onSave={handleSave}
          onClose={() => { setShowForm(false); setEditStaff(null) }}
          loading={createMutation.isPending || updateMutation.isPending}
          allStaff={staff}
        />
      </Modal>

      {assignStaff && (
        <AssignPartiesModal
          open={!!assignStaff}
          staff={assignStaff}
          onClose={() => setAssignStaff(null)}
        />
      )}

      <ConfirmDialog open={!!deactivate} onClose={() => setDeactivate(null)}
        onConfirm={() => deactivateMutation.mutate(deactivate.id)}
        loading={deactivateMutation.isPending}
        title="Deactivate Staff"
        message={`Deactivate "${deactivate?.full_name}"? They won't be able to login.`}
        confirmLabel="Deactivate" />
    </div>
  )
}