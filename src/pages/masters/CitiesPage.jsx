import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, Search, Edit2, Trash2, MapPin, Check, X } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import Modal from '@/components/ui/Modal'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import toast from 'react-hot-toast'

const INDIAN_STATES = ['Andhra Pradesh','Arunachal Pradesh','Assam','Bihar','Chhattisgarh','Delhi','Goa','Gujarat','Haryana','Himachal Pradesh','Jharkhand','Karnataka','Kerala','Madhya Pradesh','Maharashtra','Manipur','Meghalaya','Mizoram','Nagaland','Odisha','Punjab','Rajasthan','Sikkim','Tamil Nadu','Telangana','Tripura','Uttar Pradesh','Uttarakhand','West Bengal']

function useCities(search) {
  return useQuery({
    queryKey: ['cities-master', search],
    queryFn: async () => {
      let q = supabase.from('cities').select('*').order('name')
      if (search) q = q.ilike('name', `%${search}%`)
      const { data, error } = await q
      if (error) throw error
      return data || []
    },
  })
}

function CityForm({ initial, onSave, onClose, loading }) {
  const [form, setForm] = useState({ name: '', state: '', is_active: true, ...initial })
  const upd = (k, v) => setForm(p => ({ ...p, [k]: v }))
  return (
    <div className="space-y-4">
      <div>
        <label className="input-label">City Name *</label>
        <input className="input" value={form.name} onChange={e => upd('name', e.target.value)} placeholder="e.g. Mysuru" />
      </div>
      <div>
        <label className="input-label">State *</label>
        <select className="input cursor-pointer" value={form.state} onChange={e => upd('state', e.target.value)}>
          <option value="">Select state</option>
          {INDIAN_STATES.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>
      <div className="flex items-center gap-2">
        <div onClick={() => upd('is_active', !form.is_active)}
          className={`w-10 h-5 rounded-full transition-colors relative cursor-pointer ${form.is_active ? 'bg-accent-green' : 'bg-bg-border'}`}>
          <div className={`absolute top-0.5 w-4 h-4 bg-white rounded-full transition-all ${form.is_active ? 'left-5' : 'left-0.5'}`} />
        </div>
        <span className="text-sm text-text-secondary">{form.is_active ? 'Active' : 'Inactive'}</span>
      </div>
      <div className="flex gap-2 pt-1">
        <button onClick={onClose} className="btn-secondary flex-1 justify-center">Cancel</button>
        <button onClick={() => onSave(form)} disabled={loading || !form.name || !form.state} className="btn-primary flex-1 justify-center">
          {loading ? 'Saving…' : initial?.id ? 'Update' : 'Add City'}
        </button>
      </div>
    </div>
  )
}

export default function CitiesPage() {
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editItem, setEditItem] = useState(null)
  const [deleteItem, setDeleteItem] = useState(null)

  const { data: cities = [], isLoading } = useCities(search)

  const saveMutation = useMutation({
    mutationFn: async (form) => {
      const payload = { name: form.name, state: form.state, is_active: form.is_active }
      if (editItem?.id) {
        const { error } = await supabase.from('cities').update(payload).eq('id', editItem.id)
        if (error) throw error
      } else {
        const { error } = await supabase.from('cities').insert(payload)
        if (error) throw error
      }
    },
    onSuccess: () => {
      toast.success(editItem?.id ? 'City updated!' : 'City added!')
      queryClient.invalidateQueries({ queryKey: ['cities-master'] })
      queryClient.invalidateQueries({ queryKey: ['cities'] })
      setShowForm(false); setEditItem(null)
    },
    onError: (err) => toast.error(err.message),
  })

  const deleteMutation = useMutation({
    mutationFn: async (id) => {
      const { error } = await supabase.from('cities').update({ is_active: false }).eq('id', id)
      if (error) throw error
    },
    onSuccess: () => {
      toast.success('City deactivated')
      queryClient.invalidateQueries({ queryKey: ['cities-master'] })
      setDeleteItem(null)
    },
    onError: (err) => toast.error(err.message),
  })

  // Group by state
  const grouped = cities.reduce((acc, c) => {
    if (!acc[c.state]) acc[c.state] = []
    acc[c.state].push(c)
    return acc
  }, {})

  return (
    <div className="space-y-5">
      <div className="page-header">
        <div>
          <h1 className="page-title">Cities Master</h1>
          <p className="page-subtitle">{cities.length} cities</p>
        </div>
        <button onClick={() => { setEditItem(null); setShowForm(true) }} className="btn-primary">
          <Plus size={15} /> Add City
        </button>
      </div>

      <div className="relative max-w-sm">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
        <input className="input pl-9 h-9" placeholder="Search city…" value={search} onChange={e => setSearch(e.target.value)} />
      </div>

      {isLoading ? (
        <div className="card p-8 text-center text-text-muted">Loading…</div>
      ) : cities.length === 0 ? (
        <div className="card p-12 text-center">
          <MapPin size={28} className="mx-auto text-text-muted mb-3" />
          <p className="text-text-muted text-sm">No cities found</p>
          <button onClick={() => setShowForm(true)} className="btn-primary mt-3 mx-auto">Add First City</button>
        </div>
      ) : (
        <div className="space-y-4">
          {Object.entries(grouped).sort().map(([state, stateCities]) => (
            <div key={state} className="card overflow-hidden">
              <div className="px-4 py-2.5 bg-bg-elevated border-b border-bg-border">
                <span className="text-xs font-semibold text-text-muted uppercase tracking-wider">{state}</span>
                <span className="ml-2 badge bg-bg-card border-bg-border text-text-muted text-[10px]">{stateCities.length}</span>
              </div>
              <div className="divide-y divide-bg-border/50">
                {stateCities.map(city => (
                  <div key={city.id} className="flex items-center justify-between px-4 py-3 hover:bg-bg-elevated/40">
                    <div className="flex items-center gap-3">
                      <MapPin size={14} className="text-text-muted" />
                      <span className="text-text-primary text-sm font-medium">{city.name}</span>
                      {!city.is_active && (
                        <span className="badge bg-bg-elevated text-text-muted border-bg-border text-[10px]">Inactive</span>
                      )}
                    </div>
                    <div className="flex gap-1">
                      <button onClick={() => { setEditItem(city); setShowForm(true) }} className="btn-icon hover:text-accent-blue"><Edit2 size={13} /></button>
                      <button onClick={() => setDeleteItem(city)} className="btn-icon hover:text-accent-red"><Trash2 size={13} /></button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={showForm} onClose={() => { setShowForm(false); setEditItem(null) }}
        title={editItem?.id ? 'Edit City' : 'Add City'} size="sm">
        <CityForm initial={editItem} onSave={f => saveMutation.mutate(f)}
          onClose={() => { setShowForm(false); setEditItem(null) }} loading={saveMutation.isPending} />
      </Modal>

      <ConfirmDialog open={!!deleteItem} onClose={() => setDeleteItem(null)}
        onConfirm={() => deleteMutation.mutate(deleteItem.id)} loading={deleteMutation.isPending}
        title="Deactivate City" message={`Deactivate "${deleteItem?.name}"?`} confirmLabel="Deactivate" />
    </div>
  )
}
