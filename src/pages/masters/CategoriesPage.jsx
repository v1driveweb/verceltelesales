import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, Search, Edit2, Trash2, Tag } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import Modal from '@/components/ui/Modal'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import toast from 'react-hot-toast'

function useCategories(search) {
  return useQuery({
    queryKey: ['categories-master', search],
    queryFn: async () => {
      let q = supabase.from('product_categories').select('*').order('name')
      if (search) q = q.ilike('name', `%${search}%`)
      const { data, error } = await q
      if (error) throw error
      return data || []
    },
  })
}

function CategoryForm({ initial, onSave, onClose, loading }) {
  const [form, setForm] = useState({ name: '', code: '', is_active: true, ...initial })
  const upd = (k, v) => setForm(p => ({ ...p, [k]: v }))
  return (
    <div className="space-y-4">
      <div>
        <label className="input-label">Category Name *</label>
        <input className="input" value={form.name} onChange={e => upd('name', e.target.value)} placeholder="e.g. Electronics" />
      </div>
      <div>
        <label className="input-label">Short Code</label>
        <input className="input" value={form.code} onChange={e => upd('code', e.target.value.toUpperCase())} placeholder="e.g. ELEC" maxLength={10} />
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
        <button onClick={() => onSave(form)} disabled={loading || !form.name} className="btn-primary flex-1 justify-center">
          {loading ? 'Saving…' : initial?.id ? 'Update' : 'Add Category'}
        </button>
      </div>
    </div>
  )
}

export default function CategoriesPage() {
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editItem, setEditItem] = useState(null)
  const [deleteItem, setDeleteItem] = useState(null)

  const { data: categories = [], isLoading } = useCategories(search)

  const saveMutation = useMutation({
    mutationFn: async (form) => {
      const payload = { name: form.name, code: form.code || null, is_active: form.is_active }
      if (editItem?.id) {
        const { error } = await supabase.from('product_categories').update(payload).eq('id', editItem.id)
        if (error) throw error
      } else {
        const { error } = await supabase.from('product_categories').insert(payload)
        if (error) throw error
      }
    },
    onSuccess: () => {
      toast.success(editItem?.id ? 'Category updated!' : 'Category added!')
      queryClient.invalidateQueries({ queryKey: ['categories-master'] })
      queryClient.invalidateQueries({ queryKey: ['product-categories'] })
      setShowForm(false); setEditItem(null)
    },
    onError: (err) => toast.error(err.message),
  })

  const deleteMutation = useMutation({
    mutationFn: async (id) => {
      const { error } = await supabase.from('product_categories').update({ is_active: false }).eq('id', id)
      if (error) throw error
    },
    onSuccess: () => {
      toast.success('Category deactivated')
      queryClient.invalidateQueries({ queryKey: ['categories-master'] })
      setDeleteItem(null)
    },
    onError: (err) => toast.error(err.message),
  })

  const COLORS = ['text-accent-blue','text-accent-green','text-accent-cyan','text-accent-amber','text-accent-purple','text-accent-red']

  return (
    <div className="space-y-5">
      <div className="page-header">
        <div>
          <h1 className="page-title">Categories Master</h1>
          <p className="page-subtitle">{categories.length} product categories</p>
        </div>
        <button onClick={() => { setEditItem(null); setShowForm(true) }} className="btn-primary">
          <Plus size={15} /> Add Category
        </button>
      </div>

      <div className="relative max-w-sm">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
        <input className="input pl-9 h-9" placeholder="Search category…" value={search} onChange={e => setSearch(e.target.value)} />
      </div>

      {isLoading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {Array.from({ length: 6 }).map((_, i) => <div key={i} className="card p-4 h-24 animate-pulse" />)}
        </div>
      ) : categories.length === 0 ? (
        <div className="card p-12 text-center">
          <Tag size={28} className="mx-auto text-text-muted mb-3" />
          <p className="text-text-muted text-sm">No categories</p>
          <button onClick={() => setShowForm(true)} className="btn-primary mt-3 mx-auto">Add First Category</button>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {categories.map((cat, i) => (
            <div key={cat.id} className="card p-4 hover:border-bg-border/80 transition-colors group">
              <div className="flex items-start justify-between mb-3">
                <div className={`w-9 h-9 rounded-xl bg-bg-elevated border border-bg-border flex items-center justify-center ${COLORS[i % COLORS.length]}`}>
                  <Tag size={16} />
                </div>
                {!cat.is_active && <span className="badge bg-bg-elevated text-text-muted border-bg-border text-[10px]">Inactive</span>}
              </div>
              <div className="font-semibold text-text-primary text-sm">{cat.name}</div>
              {cat.code && <div className="font-mono text-xs text-text-muted mt-0.5">{cat.code}</div>}
              <div className="flex gap-1 mt-3 opacity-0 group-hover:opacity-100 transition-opacity">
                <button onClick={() => { setEditItem(cat); setShowForm(true) }} className="btn-icon hover:text-accent-blue flex-1 justify-center"><Edit2 size={13} /></button>
                <button onClick={() => setDeleteItem(cat)} className="btn-icon hover:text-accent-red flex-1 justify-center"><Trash2 size={13} /></button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={showForm} onClose={() => { setShowForm(false); setEditItem(null) }}
        title={editItem?.id ? 'Edit Category' : 'Add Category'} size="sm">
        <CategoryForm initial={editItem} onSave={f => saveMutation.mutate(f)}
          onClose={() => { setShowForm(false); setEditItem(null) }} loading={saveMutation.isPending} />
      </Modal>

      <ConfirmDialog open={!!deleteItem} onClose={() => setDeleteItem(null)}
        onConfirm={() => deleteMutation.mutate(deleteItem.id)} loading={deleteMutation.isPending}
        title="Deactivate Category" message={`Deactivate "${deleteItem?.name}"?`} confirmLabel="Deactivate" />
    </div>
  )
}
