import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Plus, Search, Upload, Edit2, Trash2, Download,
  Building2, RefreshCw, AlertCircle, CheckCircle, Trash
} from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { PARTY_CATEGORY_META } from '@/lib/utils'
import Modal from '@/components/ui/Modal'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import Pagination from '@/components/ui/Pagination'
import toast from 'react-hot-toast'
import * as XLSX from 'xlsx'

const PAGE_SIZE = 15

function useParties({ page, search, category, active }) {
  return useQuery({
    queryKey: ['parties', page, search, category, active],
    queryFn: async () => {
      let query = supabase
        .from('parties')
        .select('*, cities(name, state), product_categories(name)', { count: 'exact' })
        .order('name')
        .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1)
      if (search) query = query.ilike('name', `%${search}%`)
      if (category) query = query.eq('category', category)
      if (active !== 'all') query = query.eq('is_active', active === 'active')
      const { data, error, count } = await query
      if (error) throw error
      return { data, count }
    },
  })
}

function useCities() {
  return useQuery({
    queryKey: ['cities'],
    queryFn: async () => {
      const { data } = await supabase.from('cities').select('*').eq('is_active', true).order('name')
      return data || []
    },
  })
}

function useProductCategories() {
  return useQuery({
    queryKey: ['product-categories'],
    queryFn: async () => {
      const { data } = await supabase.from('product_categories').select('*').eq('is_active', true).order('name')
      return data || []
    },
  })
}

function PartyForm({ initial, onSave, onClose, loading, cities, productCategories }) {
  const [form, setForm] = useState({
    name: '', code: '', mobile: '', mobile_alt: '', email: '',
    city_id: '', category: 'C', product_category_id: '',
    route: '', salesman: '',
    gst_number: '', address: '', notes: '', is_active: true,
    ...initial,
  })
  const upd = (k, v) => setForm(p => ({ ...p, [k]: v }))
  const missing = !form.name || !form.mobile || !form.route || !form.salesman || !form.code

  return (
    <div className="space-y-4 max-h-[70vh] overflow-y-auto pr-1">
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2">
          <label className="input-label">Party Name *</label>
          <input className="input" value={form.name} onChange={e => upd('name', e.target.value)} placeholder="Enter party name" />
        </div>
        <div>
          <label className="input-label">Unique Code *</label>
          <input className="input" value={form.code} onChange={e => upd('code', e.target.value)} placeholder="P001" />
        </div>
        <div>
          <label className="input-label">Category</label>
          <select className="input cursor-pointer" value={form.category} onChange={e => upd('category', e.target.value)}>
            {Object.entries(PARTY_CATEGORY_META).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
        </div>
        <div>
          <label className="input-label">Mobile *</label>
          <input className="input" value={form.mobile} onChange={e => upd('mobile', e.target.value)} placeholder="9876543210" />
        </div>
        <div>
          <label className="input-label">Alt Mobile</label>
          <input className="input" value={form.mobile_alt} onChange={e => upd('mobile_alt', e.target.value)} placeholder="Secondary" />
        </div>
        <div>
          <label className="input-label">Route *</label>
          <input className="input" value={form.route} onChange={e => upd('route', e.target.value)} placeholder="e.g. Mysore, JC Road" />
        </div>
        <div>
          <label className="input-label">Salesman *</label>
          <input className="input" value={form.salesman} onChange={e => upd('salesman', e.target.value)} placeholder="Assigned salesman" />
        </div>
        <div className="col-span-2">
          <label className="input-label">Email</label>
          <input type="email" className="input" value={form.email} onChange={e => upd('email', e.target.value)} placeholder="party@email.com" />
        </div>
        <div>
          <label className="input-label">City</label>
          <select className="input cursor-pointer" value={form.city_id} onChange={e => upd('city_id', e.target.value)}>
            <option value="">Select city</option>
            {cities?.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div>
          <label className="input-label">Product Category</label>
          <select className="input cursor-pointer" value={form.product_category_id} onChange={e => upd('product_category_id', e.target.value)}>
            <option value="">Select category</option>
            {productCategories?.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div>
          <label className="input-label">GST Number</label>
          <input className="input" value={form.gst_number} onChange={e => upd('gst_number', e.target.value)} placeholder="GSTIN" />
        </div>
        <div>
          <label className="input-label">Status</label>
          <select className="input cursor-pointer" value={form.is_active ? 'active' : 'inactive'} onChange={e => upd('is_active', e.target.value === 'active')}>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>
        <div className="col-span-2">
          <label className="input-label">Address</label>
          <textarea className="input resize-none h-16 text-sm" value={form.address} onChange={e => upd('address', e.target.value)} placeholder="Full address" />
        </div>
        <div className="col-span-2">
          <label className="input-label">Notes</label>
          <textarea className="input resize-none h-14 text-sm" value={form.notes} onChange={e => upd('notes', e.target.value)} placeholder="Internal notes" />
        </div>
      </div>
      {missing && (
        <p className="text-xs text-accent-amber flex items-center gap-1">
          <AlertCircle size={11} /> Name, Code, Mobile, Route and Salesman are required
        </p>
      )}
      <div className="flex gap-2 pt-2 sticky bottom-0 bg-bg-secondary pb-1">
        <button onClick={onClose} className="btn-secondary flex-1 justify-center">Cancel</button>
        <button onClick={() => onSave(form)} disabled={loading || missing} className="btn-primary flex-1 justify-center">
          {loading ? 'Saving…' : initial?.id ? 'Update Party' : 'Add Party'}
        </button>
      </div>
    </div>
  )
}

// ── Bulk Upload Modal ────────────────────────────────────────
function ExcelUploadModal({ open, onClose }) {
  const [rows, setRows] = useState([])
  const [preview, setPreview] = useState({ valid: [], invalid: [] })
  const [loading, setLoading] = useState(false)
  const queryClient = useQueryClient()

  const REQUIRED = ['Party Name', 'Code', 'Mobile', 'Route', 'Salesman']

  const handleFile = (e) => {
    const file = e.target.files[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (evt) => {
      const wb = XLSX.read(evt.target.result, { type: 'binary' })
      const ws = wb.Sheets[wb.SheetNames[0]]
      const data = XLSX.utils.sheet_to_json(ws, { defval: '' })
      const parsed = data.slice(0, 1000).map((row, i) => {
        const name    = String(row['Party Name'] || row['Customer Name'] || row['name'] || '').trim()
        const code    = String(row['Code'] || row['code'] || '').trim()
        const mobile  = String(row['Mobile'] || row['Phone'] || row['phone number'] || '').trim()
        const route   = String(row['Route'] || row['ROUTE'] || '').trim()
        const salesman= String(row['Salesman'] || row['salesman'] || '').trim()
        const missing = []
        if (!name)     missing.push('Party Name')
        if (!code)     missing.push('Code')
        if (!mobile)   missing.push('Mobile')
        if (!route)    missing.push('Route')
        if (!salesman) missing.push('Salesman')
        return {
          _row: i + 2, _missing: missing,
          name, code, mobile, route, salesman,
          mobile_alt: String(row['Alt Mobile'] || '').trim() || null,
          email:      String(row['Email'] || '').trim() || null,
          category:   ['A','B','C','D'].includes(String(row['Category']).trim()) ? String(row['Category']).trim() : 'C',
          address:    String(row['Address'] || '').trim() || null,
          is_active:  true,
        }
      })
      const valid   = parsed.filter(r => r._missing.length === 0)
      const invalid = parsed.filter(r => r._missing.length > 0)
      setRows(parsed)
      setPreview({ valid, invalid })
    }
    reader.readAsBinaryString(file)
  }

  const downloadTemplate = () => {
    const ws = XLSX.utils.json_to_sheet([
      { 'Party Name': 'Sample Party Ltd', 'Code': 'P001', 'Mobile': '9876543210', 'Route': 'Mysore', 'Salesman': 'Rajan', 'Category': 'A', 'Alt Mobile': '', 'Email': '', 'Address': '' },
      { 'Party Name': 'Demo Traders',     'Code': 'P002', 'Mobile': '9876543211', 'Route': 'JC Road', 'Salesman': 'Kumar', 'Category': 'B', 'Alt Mobile': '', 'Email': '', 'Address': '' },
    ])
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Parties')
    XLSX.writeFile(wb, 'party-upload-template.xlsx')
  }

  // UPSERT: match by code → update existing, insert new, delete not in file
  const handleUpload = async () => {
    if (!preview.valid.length) return
    setLoading(true)
    try {
      const uploadCodes = preview.valid.map(r => r.code)

      // 1. Upsert all valid rows by code
      for (let i = 0; i < preview.valid.length; i += 200) {
        const chunk = preview.valid.slice(i, i + 200).map(({ _row, _missing, ...r }) => r)
        const { error } = await supabase.from('parties')
          .upsert(chunk, { onConflict: 'code', ignoreDuplicates: false })
        if (error) throw error
      }

      // 2. Delete parties whose code is NOT in this upload
      const { data: existing } = await supabase.from('parties').select('id, code')
      const toDelete = existing?.filter(p => p.code && !uploadCodes.includes(p.code)).map(p => p.id) || []
      if (toDelete.length > 0) {
        await supabase.from('parties').delete().in('id', toDelete)
      }

      toast.success(`✓ ${preview.valid.length} upserted · ${toDelete.length} removed · ${preview.invalid.length} skipped`)
      queryClient.invalidateQueries({ queryKey: ['parties'] })
      onClose(); setRows([]); setPreview({ valid: [], invalid: [] })
    } catch (err) {
      toast.error(err.message)
    } finally { setLoading(false) }
  }

  return (
    <Modal open={open} onClose={onClose} title="Bulk Upload / Sync Parties" size="lg">
      <div className="space-y-4">
        <div className="flex items-center justify-between p-3 bg-bg-elevated rounded-lg border border-bg-border">
          <div>
            <p className="text-sm font-medium text-text-primary">Download Template First</p>
            <p className="text-xs text-text-muted mt-0.5">Required: Party Name, Code, Mobile, Route, Salesman</p>
          </div>
          <button onClick={downloadTemplate} className="btn-secondary text-xs py-1.5"><Download size={13} /> Template</button>
        </div>

        <div className="p-3 bg-accent-amber/10 border border-accent-amber/20 rounded-lg text-xs text-accent-amber flex items-start gap-2">
          <AlertCircle size={13} className="mt-0.5 shrink-0" />
          <span><b>Sync mode:</b> Records matching by Code will be updated. Records in DB but NOT in this file will be deleted. New codes will be inserted.</span>
        </div>

        <label className="flex flex-col items-center justify-center h-24 border-2 border-dashed border-bg-border rounded-xl cursor-pointer hover:border-accent-blue/40 transition-colors bg-bg-elevated">
          <Upload size={20} className="text-text-muted mb-1" />
          <span className="text-sm text-text-muted">Click to select .xlsx file</span>
          <input type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={handleFile} key={rows.length} />
        </label>

        {rows.length > 0 && (
          <div className="space-y-2">
            <div className="flex gap-2">
              <div className="flex-1 p-3 bg-accent-green/10 border border-accent-green/20 rounded-lg text-sm text-accent-green flex items-center gap-2">
                <CheckCircle size={14} /> {preview.valid.length} valid rows
              </div>
              {preview.invalid.length > 0 && (
                <div className="flex-1 p-3 bg-accent-red/10 border border-accent-red/20 rounded-lg text-sm text-accent-red flex items-center gap-2">
                  <AlertCircle size={14} /> {preview.invalid.length} skipped (missing fields)
                </div>
              )}
            </div>
            {preview.invalid.length > 0 && (
              <div className="max-h-24 overflow-y-auto text-xs text-text-muted space-y-0.5 bg-bg-elevated rounded-lg p-2">
                {preview.invalid.map(r => (
                  <div key={r._row}>Row {r._row}: missing {r._missing.join(', ')}</div>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="flex gap-2">
          <button onClick={onClose} className="btn-secondary flex-1 justify-center">Cancel</button>
          <button onClick={handleUpload} disabled={!preview.valid.length || loading} className="btn-primary flex-1 justify-center">
            {loading ? 'Syncing…' : `Sync ${preview.valid.length} Parties`}
          </button>
        </div>
      </div>
    </Modal>
  )
}

export default function PartiesPage() {
  const queryClient = useQueryClient()
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [active, setActive] = useState('active')
  const [showForm, setShowForm] = useState(false)
  const [editParty, setEditParty] = useState(null)
  const [deleteParty, setDeleteParty] = useState(null)
  const [deleteAll, setDeleteAll] = useState(false)
  const [showUpload, setShowUpload] = useState(false)
  const [formLoading, setFormLoading] = useState(false)

  const { data, isLoading, refetch } = useParties({ page, search, category, active })
  const { data: cities } = useCities()
  const { data: productCategories } = useProductCategories()

  const parties = data?.data || []
  const total = data?.count || 0
  const totalPages = Math.ceil(total / PAGE_SIZE)

  const saveMutation = useMutation({
    mutationFn: async (form) => {
      const payload = {
        name: form.name, code: form.code || null, mobile: form.mobile || null,
        mobile_alt: form.mobile_alt || null, email: form.email || null,
        city_id: form.city_id || null, category: form.category,
        product_category_id: form.product_category_id || null,
        route: form.route || null, salesman: form.salesman || null,
        gst_number: form.gst_number || null, address: form.address || null,
        notes: form.notes || null, is_active: form.is_active,
      }
      if (form.id) {
        const { error } = await supabase.from('parties').update(payload).eq('id', form.id)
        if (error) throw error
      } else {
        const { error } = await supabase.from('parties').insert(payload)
        if (error) throw error
      }
    },
    onSuccess: () => {
      toast.success('Party saved!')
      queryClient.invalidateQueries({ queryKey: ['parties'] })
      setShowForm(false); setEditParty(null)
    },
    onError: err => toast.error(err.message),
  })

  const deleteMutation = useMutation({
    mutationFn: async (id) => {
      const { error } = await supabase.from('parties').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: () => {
      toast.success('Deleted')
      queryClient.invalidateQueries({ queryKey: ['parties'] })
      setDeleteParty(null)
    },
    onError: err => toast.error(err.message),
  })

  const deleteAllMutation = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from('parties').delete().neq('id', '00000000-0000-0000-0000-000000000000')
      if (error) throw error
    },
    onSuccess: () => {
      toast.success('All parties deleted')
      queryClient.invalidateQueries({ queryKey: ['parties'] })
      setDeleteAll(false)
    },
    onError: err => toast.error(err.message),
  })

  const handleSave = async (form) => {
    setFormLoading(true)
    await saveMutation.mutateAsync(form).catch(() => null)
    setFormLoading(false)
  }

  return (
    <div className="space-y-4">
      <div className="page-header">
        <div>
          <h1 className="page-title">Parties Master</h1>
          <p className="page-subtitle">{total} parties total</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setDeleteAll(true)} className="btn-danger text-xs">
            <Trash size={13} /> Delete All
          </button>
          <button onClick={() => setShowUpload(true)} className="btn-secondary">
            <Upload size={14} /> Bulk Sync
          </button>
          <button onClick={() => { setEditParty(null); setShowForm(true) }} className="btn-primary">
            <Plus size={15} /> Add Party
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 min-w-48">
          <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-text-muted" />
          <input className="input pl-8 h-9 text-sm" placeholder="Search parties…"
            value={search} onChange={e => { setSearch(e.target.value); setPage(1) }} />
        </div>
        <select className="input h-9 text-sm w-32 cursor-pointer" value={category} onChange={e => { setCategory(e.target.value); setPage(1) }}>
          <option value="">All Categories</option>
          {Object.entries(PARTY_CATEGORY_META).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
        <select className="input h-9 text-sm w-28 cursor-pointer" value={active} onChange={e => { setActive(e.target.value); setPage(1) }}>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="all">All</option>
        </select>
        <button onClick={() => refetch()} className="btn-icon"><RefreshCw size={14} /></button>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        <div className="table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>Party Name</th><th>Code</th><th>Mobile</th>
                <th>Route</th><th>Salesman</th><th>Category</th><th>Status</th><th></th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                Array.from({ length: 8 }).map((_, i) => (
                  <tr key={i}>{Array.from({ length: 8 }).map((_, j) => (
                    <td key={j}><div className="h-4 bg-bg-elevated rounded animate-pulse" /></td>
                  ))}</tr>
                ))
              ) : parties.length === 0 ? (
                <tr><td colSpan={8} className="text-center py-10 text-text-muted">No parties found</td></tr>
              ) : parties.map(p => (
                <tr key={p.id}>
                  <td>
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full bg-accent-blue/10 text-accent-blue text-xs font-bold flex items-center justify-center shrink-0">
                        {p.name.charAt(0)}
                      </div>
                      <span className="font-medium text-text-primary">{p.name}</span>
                    </div>
                  </td>
                  <td className="font-mono text-text-muted text-xs">{p.code || '—'}</td>
                  <td>{p.mobile || '—'}</td>
                  <td>{p.route || '—'}</td>
                  <td>{p.salesman || '—'}</td>
                  <td>
                    <span className={`badge ${PARTY_CATEGORY_META[p.category]?.bg || 'bg-bg-elevated'} ${PARTY_CATEGORY_META[p.category]?.color || 'text-text-muted'} border-current/20`}>
                      {PARTY_CATEGORY_META[p.category]?.label || p.category}
                    </span>
                  </td>
                  <td>
                    <span className={`badge text-xs ${p.is_active ? 'bg-accent-green/10 text-accent-green border-accent-green/20' : 'bg-bg-elevated text-text-muted border-bg-border'}`}>
                      {p.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td>
                    <div className="flex items-center gap-1">
                      <button onClick={() => { setEditParty(p); setShowForm(true) }} className="btn-icon hover:text-accent-blue"><Edit2 size={13} /></button>
                      <button onClick={() => setDeleteParty(p)} className="btn-icon hover:text-accent-red"><Trash2 size={13} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {totalPages > 1 && (
          <div className="px-4 py-3 border-t border-bg-border">
            <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
          </div>
        )}
      </div>

      {/* Add/Edit Modal */}
      <Modal open={showForm} onClose={() => { setShowForm(false); setEditParty(null) }}
        title={editParty ? 'Edit Party' : 'Add Party'} size="lg">
        <PartyForm initial={editParty} onSave={handleSave} onClose={() => { setShowForm(false); setEditParty(null) }}
          loading={formLoading} cities={cities} productCategories={productCategories} />
      </Modal>

      <ExcelUploadModal open={showUpload} onClose={() => setShowUpload(false)} />

      <ConfirmDialog open={!!deleteParty} onClose={() => setDeleteParty(null)}
        onConfirm={() => deleteMutation.mutate(deleteParty.id)} loading={deleteMutation.isPending}
        title="Delete Party" message={`Delete "${deleteParty?.name}"? This cannot be undone.`} confirmLabel="Delete" />

      <ConfirmDialog open={deleteAll} onClose={() => setDeleteAll(false)}
        onConfirm={() => deleteAllMutation.mutate()} loading={deleteAllMutation.isPending}
        title="Delete ALL Parties"
        message="This will permanently delete ALL parties and their assignments. This cannot be undone."
        confirmLabel="Delete All" />
    </div>
  )
}