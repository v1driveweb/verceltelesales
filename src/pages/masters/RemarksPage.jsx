import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, Edit2, Trash2, GripVertical, MessageSquare, Check, X } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import toast from 'react-hot-toast'

function useRemarks() {
  return useQuery({
    queryKey: ['remarks-master'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('remarks_master').select('*')
        .order('sort_order').order('created_at')
      if (error) throw error
      return data || []
    },
  })
}

function InlineEdit({ value, onSave, onCancel }) {
  const [text, setText] = useState(value)
  return (
    <div className="flex items-center gap-2 flex-1">
      <input className="input h-8 text-sm flex-1" value={text}
        onChange={e => setText(e.target.value)} autoFocus
        onKeyDown={e => { if (e.key === 'Enter') onSave(text); if (e.key === 'Escape') onCancel() }} />
      <button onClick={() => onSave(text)} disabled={!text.trim()} className="btn-icon text-accent-green"><Check size={15} /></button>
      <button onClick={onCancel} className="btn-icon text-accent-red"><X size={15} /></button>
    </div>
  )
}

export default function RemarksPage() {
  const queryClient = useQueryClient()
  const [editingId, setEditingId] = useState(null)
  const [addingNew, setAddingNew] = useState(false)
  const [deleteItem, setDeleteItem] = useState(null)
  const { data: remarks = [], isLoading } = useRemarks()

  const saveMutation = useMutation({
    mutationFn: async ({ id, text }) => {
      if (id) {
        const { error } = await supabase.from('remarks_master').update({ text }).eq('id', id)
        if (error) throw error
      } else {
        const maxOrder = Math.max(0, ...remarks.map(r => r.sort_order || 0))
        const { error } = await supabase.from('remarks_master').insert({ text, sort_order: maxOrder + 1 })
        if (error) throw error
      }
    },
    onSuccess: () => {
      toast.success('Saved!')
      queryClient.invalidateQueries({ queryKey: ['remarks-master'] })
      setEditingId(null); setAddingNew(false)
    },
    onError: err => toast.error(err.message),
  })

  const toggleMutation = useMutation({
    mutationFn: async ({ id, is_active }) => {
      const { error } = await supabase.from('remarks_master').update({ is_active }).eq('id', id)
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['remarks-master'] }),
    onError: err => toast.error(err.message),
  })

  const deleteMutation = useMutation({
    mutationFn: async (id) => {
      const { error } = await supabase.from('remarks_master').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: () => {
      toast.success('Deleted')
      queryClient.invalidateQueries({ queryKey: ['remarks-master'] })
      setDeleteItem(null)
    },
    onError: err => toast.error(err.message),
  })

  return (
    <div className="space-y-5 max-w-2xl">
      <div className="page-header">
        <div>
          <h1 className="page-title">Remarks Manager</h1>
          <p className="page-subtitle">Quick remarks shown to salesman during calls</p>
        </div>
        <button onClick={() => setAddingNew(true)} disabled={addingNew} className="btn-primary">
          <Plus size={15} /> Add Remark
        </button>
      </div>

      <div className="card overflow-hidden">
        <div className="px-4 py-3 border-b border-bg-border bg-bg-elevated/50 text-xs text-text-muted flex items-center gap-2">
          <MessageSquare size={12} /> {remarks.filter(r => r.is_active).length} active · {remarks.length} total
        </div>
        <div className="divide-y divide-bg-border/50">
          {isLoading ? Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3 px-4 py-3.5">
              <div className="h-4 bg-bg-elevated rounded animate-pulse flex-1" />
            </div>
          )) : remarks.length === 0 ? (
            <div className="p-10 text-center">
              <MessageSquare size={24} className="mx-auto text-text-muted mb-3" />
              <p className="text-text-muted text-sm">No remarks yet.</p>
            </div>
          ) : remarks.map((r, i) => (
            <div key={r.id} className={`flex items-center gap-3 px-4 py-3.5 hover:bg-bg-elevated/40 transition-colors ${!r.is_active ? 'opacity-50' : ''}`}>
              <GripVertical size={14} className="text-text-muted shrink-0" />
              <span className="w-5 h-5 rounded-full bg-bg-elevated border border-bg-border text-text-muted text-xs flex items-center justify-center shrink-0">{i + 1}</span>
              {editingId === r.id ? (
                <InlineEdit value={r.text}
                  onSave={text => saveMutation.mutate({ id: r.id, text })}
                  onCancel={() => setEditingId(null)} />
              ) : (
                <>
                  <span className="flex-1 text-sm text-text-primary">{r.text}</span>
                  <div className="flex items-center gap-1 shrink-0">
                    <button onClick={() => toggleMutation.mutate({ id: r.id, is_active: !r.is_active })}
                      className={`text-xs px-2 py-0.5 rounded-full border transition-colors ${r.is_active ? 'bg-accent-green/10 text-accent-green border-accent-green/20' : 'bg-bg-elevated text-text-muted border-bg-border'}`}>
                      {r.is_active ? 'Active' : 'Off'}
                    </button>
                    <button onClick={() => setEditingId(r.id)} className="btn-icon hover:text-accent-blue"><Edit2 size={13} /></button>
                    <button onClick={() => setDeleteItem(r)} className="btn-icon hover:text-accent-red"><Trash2 size={13} /></button>
                  </div>
                </>
              )}
            </div>
          ))}
          {addingNew && (
            <div className="flex items-center gap-3 px-4 py-3.5 bg-accent-blue/5 border-t border-accent-blue/20">
              <MessageSquare size={14} className="text-accent-blue shrink-0" />
              <InlineEdit value=""
                onSave={text => saveMutation.mutate({ text })}
                onCancel={() => setAddingNew(false)} />
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog open={!!deleteItem} onClose={() => setDeleteItem(null)}
        onConfirm={() => deleteMutation.mutate(deleteItem.id)} loading={deleteMutation.isPending}
        title="Delete Remark" message={`Delete "${deleteItem?.text}"?`} confirmLabel="Delete" />
    </div>
  )
}