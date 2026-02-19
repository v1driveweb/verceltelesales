import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Upload, Download, RefreshCw,
  AlertCircle, CheckCircle, Calendar, Trash2, Trash
} from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/store/authStore'
import { formatDate, formatCurrency, getTodayISO } from '@/lib/utils'
import * as XLSX from 'xlsx'
import toast from 'react-hot-toast'
import ConfirmDialog from '@/components/ui/ConfirmDialog'

function parseNum(val) {
  if (!val && val !== 0) return 0
  return parseFloat(String(val).replace(/,/g, '')) || 0
}

function useBatches() {
  return useQuery({
    queryKey: ['sales-batches'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('sales_upload_batches')
        .select('*, profiles(full_name)')
        .order('created_at', { ascending: false })
        .limit(30)
      if (error) throw error
      return data || []
    },
  })
}

function useBatchData(batchId) {
  return useQuery({
    queryKey: ['sales-data', batchId],
    enabled: !!batchId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('sales_data')
        .select('*, parties(name)')
        .eq('batch_id', batchId)
        .order('customer_name')
      if (error) throw error
      return data || []
    },
  })
}

function useSalesSummary() {
  return useQuery({
    queryKey: ['sales-summary'],
    queryFn: async () => {
      const { data } = await supabase
        .from('sales_data')
        .select('tax_paid_value, qty, bill_date')
      const rows = data || []
      const totalTaxPaid = rows.reduce((s, r) => s + parseNum(r.tax_paid_value), 0)
      const totalQty = rows.reduce((s, r) => s + parseNum(r.qty), 0)
      const uniqueDates = [...new Set(rows.map(r => r.bill_date))].length
      return { totalTaxPaid, totalQty, uniqueDates }
    },
  })
}

function downloadTemplate() {
  const ws = XLSX.utils.json_to_sheet([{
    'Billdate': '2/2/2026',
    'Customer Name': 'Sample Party Ltd',
    'Item Master Group': 'Bosch Sac',
    'ROUTE': 'Mysore',
    'Business Vertical': 'BCS',
    'Part No': 'F002H20387',
    'Avg Price': 202.32,
    'Taxpaidvalue': 477.48,
    'Taxlessvalue': 404.63,
    'Qty': 2,
  }])
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Sales')
  XLSX.writeFile(wb, 'tally-sales-template.xlsx')
}

export default function SalesPage() {
  const { profile } = useAuthStore()
  const queryClient = useQueryClient()
  const [billDate, setBillDate] = useState(getTodayISO())
  const [rows, setRows] = useState([])
  const [selectedBatch, setSelectedBatch] = useState(null)
  const [deleteAll, setDeleteAll] = useState(false)

  const { data: batches = [], refetch: refetchBatches } = useBatches()
  const { data: batchData = [] } = useBatchData(selectedBatch)
  const { data: summary = {} } = useSalesSummary()

  const handleFile = (e) => {
    const file = e.target.files[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (evt) => {
      const wb = XLSX.read(evt.target.result, { type: 'binary' })
      const ws = wb.Sheets[wb.SheetNames[0]]
      const data = XLSX.utils.sheet_to_json(ws, { defval: '', raw: false })
      setRows(data.slice(0, 5000))
      const firstRow = data[0]
      const dateVal = firstRow?.['Billdate'] || firstRow?.['Bill Date'] || firstRow?.['billdate']
      if (dateVal) {
        try {
          const parts = String(dateVal).split('/')
          if (parts.length === 3) {
            const d = new Date(`${parts[2]}-${parts[1].padStart(2,'0')}-${parts[0].padStart(2,'0')}`)
            if (!isNaN(d)) setBillDate(d.toISOString().split('T')[0])
          }
        } catch {}
      }
    }
    reader.readAsBinaryString(file)
  }

  const uploadMutation = useMutation({
    mutationFn: async () => {
      if (!rows.length) throw new Error('No data selected')

      // Delete existing data for this date
      const { data: oldBatches } = await supabase
        .from('sales_upload_batches').select('id').eq('replace_date', billDate)
      if (oldBatches?.length) {
        const oldIds = oldBatches.map(b => b.id)
        await supabase.from('sales_data').delete().in('batch_id', oldIds)
        await supabase.from('sales_upload_batches').delete().in('id', oldIds)
      }

      // Create batch
      const { data: batch, error: bErr } = await supabase
        .from('sales_upload_batches')
        .insert({
          file_name: `tally-${billDate}.xlsx`,
          sale_date: billDate,
          replace_date: billDate,
          uploaded_by: profile.id,
          row_count: rows.length,
          status: 'processing',
        })
        .select().single()
      if (bErr) throw bErr

      // Fetch parties for matching
      const { data: parties } = await supabase.from('parties').select('id, name').eq('is_active', true)
      const partyMap = {}
      parties?.forEach(p => { partyMap[p.name.toLowerCase().trim()] = p.id })

      // Build records
      const records = rows.map(row => {
        const custName = String(row['Customer Name'] || row['customer name'] || row['CUSTOMER NAME'] || '').trim()
        return {
          batch_id: batch.id,
          bill_date: billDate,
          customer_name: custName,
          party_id: partyMap[custName.toLowerCase()] || null,
          item_group: String(row['Item Master Group'] || row['item master group'] || '').trim() || null,
          route: String(row['ROUTE'] || row['Route'] || row['route'] || '').trim() || null,
          business_vertical: String(row['Business Vertical'] || row['business vertical'] || '').trim() || null,
          part_no: String(row['Part No'] || row['part no'] || row['PartNo'] || '').trim() || null,
          avg_price: parseNum(row['Avg Price'] || row['avg price'] || 0),
          tax_paid_value: parseNum(row['Taxpaidvalue'] || row['Tax Paid Value'] || row['taxpaidvalue'] || 0),
          tax_less_value: parseNum(row['Taxlessvalue'] || row['Tax Less Value'] || row['taxlessvalue'] || 0),
          qty: parseNum(row['Qty'] || row['qty'] || row['QTY'] || 0),
        }
      }).filter(r => r.customer_name)

      // Insert in chunks
      for (let i = 0; i < records.length; i += 500) {
        const { error } = await supabase.from('sales_data').insert(records.slice(i, i + 500))
        if (error) throw error
      }

      await supabase.from('sales_upload_batches').update({ status: 'done', row_count: records.length }).eq('id', batch.id)
      const matched = records.filter(r => r.party_id).length
      return { total: records.length, matched }
    },
    onSuccess: ({ total, matched }) => {
      toast.success(`✓ ${total} rows uploaded. ${matched} matched to parties.`)
      queryClient.invalidateQueries()
      setRows([])
    },
    onError: (err) => toast.error(err.message),
  })

  const deleteBatchMutation = useMutation({
    mutationFn: async (batchId) => {
      await supabase.from('sales_data').delete().eq('batch_id', batchId)
      await supabase.from('sales_upload_batches').delete().eq('id', batchId)
    },
    onSuccess: () => {
      toast.success('Batch deleted')
      queryClient.invalidateQueries()
      setSelectedBatch(null)
    },
    onError: (err) => toast.error(err.message),
  })

  const deleteAllMutation = useMutation({
    mutationFn: async () => {
      await supabase.from('sales_data').delete().neq('id', '00000000-0000-0000-0000-000000000000')
      await supabase.from('sales_upload_batches').delete().neq('id', '00000000-0000-0000-0000-000000000000')
    },
    onSuccess: () => {
      toast.success('All sales data deleted')
      queryClient.invalidateQueries()
      setDeleteAll(false)
    },
    onError: (err) => toast.error(err.message),
  })

  return (
    <div className="space-y-5">
      <div className="page-header">
        <div>
          <h1 className="page-title">Sales Data</h1>
          <p className="page-subtitle">Daily Tally dump — replaces previous data for same date</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setDeleteAll(true)} className="btn-danger text-xs">
            <Trash size={13} /> Delete All
          </button>
          <button onClick={downloadTemplate} className="btn-secondary">
            <Download size={14} /> Template
          </button>
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-3 gap-4">
        <div className="card p-4 text-center">
          <div className="text-2xl font-bold font-mono text-accent-green">{formatCurrency(summary.totalTaxPaid)}</div>
          <div className="text-xs text-text-muted mt-1">Total Tax Paid Value</div>
        </div>
        <div className="card p-4 text-center">
          <div className="text-2xl font-bold font-mono text-accent-blue">{Number(summary.totalQty || 0).toLocaleString('en-IN')}</div>
          <div className="text-xs text-text-muted mt-1">Total Qty</div>
        </div>
        <div className="card p-4 text-center">
          <div className="text-2xl font-bold font-mono text-accent-amber">{summary.uniqueDates || 0}</div>
          <div className="text-xs text-text-muted mt-1">Days Uploaded</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Upload panel */}
        <div className="space-y-4">
          <div className="card p-5 space-y-4">
            <h3 className="font-semibold text-text-primary flex items-center gap-2">
              <Upload size={16} className="text-accent-blue" /> Upload Tally Dump
            </h3>
            <div>
              <label className="input-label">Bill Date</label>
              <div className="flex items-center gap-2 bg-bg-elevated border border-bg-border rounded-lg px-3 py-2">
                <Calendar size={14} className="text-text-muted" />
                <input type="date" value={billDate} onChange={e => setBillDate(e.target.value)}
                  className="bg-transparent text-text-primary text-sm outline-none flex-1" />
              </div>
              <p className="text-xs text-accent-amber mt-1">⚠ Uploading will replace all existing data for this date</p>
            </div>
            <label className="flex flex-col items-center justify-center h-28 border-2 border-dashed border-bg-border rounded-xl cursor-pointer hover:border-accent-blue/40 bg-bg-elevated transition-colors">
              <Upload size={20} className="text-text-muted mb-2" />
              <span className="text-sm text-text-muted">Select Tally Excel file</span>
              <span className="text-xs text-text-muted mt-1">Columns auto-detected</span>
              <input type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={handleFile} key={rows.length} />
            </label>
            {rows.length > 0 && (
              <div className="p-3 bg-accent-green/10 border border-accent-green/20 rounded-lg text-sm text-accent-green flex items-center gap-2">
                <CheckCircle size={15} /> {rows.length} rows ready for {billDate}
              </div>
            )}
            <button onClick={() => uploadMutation.mutate()}
              disabled={!rows.length || uploadMutation.isPending}
              className="btn-primary w-full justify-center">
              {uploadMutation.isPending ? 'Uploading & replacing…' : `Upload ${rows.length || ''} Rows`}
            </button>
          </div>
        </div>

        {/* History + detail */}
        <div className="lg:col-span-2 space-y-4">
          <div className="card overflow-hidden">
            <div className="px-4 py-3 border-b border-bg-border flex items-center justify-between">
              <span className="font-medium text-text-primary text-sm">Upload History</span>
              <button onClick={() => refetchBatches()} className="btn-icon"><RefreshCw size={13} /></button>
            </div>
            <div className="divide-y divide-bg-border/50 max-h-56 overflow-y-auto">
              {batches.length === 0
                ? <div className="p-6 text-center text-text-muted text-sm">No uploads yet</div>
                : batches.map(b => (
                  <div key={b.id}
                    onClick={() => setSelectedBatch(selectedBatch === b.id ? null : b.id)}
                    className={`flex items-center justify-between px-4 py-3 cursor-pointer hover:bg-bg-elevated transition-colors ${selectedBatch === b.id ? 'bg-accent-blue/5' : ''}`}>
                    <div>
                      <div className="text-sm font-medium text-text-primary">{formatDate(b.replace_date || b.sale_date)}</div>
                      <div className="text-xs text-text-muted">{b.row_count} rows · {b.profiles?.full_name}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`badge text-xs ${b.status === 'done' ? 'bg-accent-green/10 text-accent-green border-accent-green/20' : 'bg-accent-amber/10 text-accent-amber border-accent-amber/20'}`}>
                        {b.status === 'done' ? <CheckCircle size={10} /> : <AlertCircle size={10} />} {b.status}
                      </span>
                      <button onClick={e => { e.stopPropagation(); deleteBatchMutation.mutate(b.id) }}
                        className="btn-icon hover:text-accent-red">
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                ))
              }
            </div>
          </div>

          {selectedBatch && (
            <div className="card overflow-hidden">
              <div className="px-4 py-3 border-b border-bg-border text-sm font-medium text-text-primary">
                Batch Detail — {batchData.length} records
              </div>
              <div className="table-wrapper max-h-96 overflow-y-auto">
                <table className="data-table text-xs">
                  <thead>
                    <tr>
                      <th>Customer</th><th>Matched</th><th>Item Group</th>
                      <th>Route</th><th>Vertical</th><th>Part No</th>
                      <th>Qty</th><th>Tax Paid</th><th>Tax Less</th>
                    </tr>
                  </thead>
                  <tbody>
                    {batchData.map(row => (
                      <tr key={row.id}>
                        <td className="font-medium text-text-primary max-w-36 truncate">{row.customer_name}</td>
                        <td>
                          {row.party_id
                            ? <span className="badge bg-accent-green/10 text-accent-green border-accent-green/20"><CheckCircle size={9} /> Yes</span>
                            : <span className="badge bg-accent-red/10 text-accent-red border-accent-red/20"><AlertCircle size={9} /> No</span>}
                        </td>
                        <td>{row.item_group || '—'}</td>
                        <td>{row.route || '—'}</td>
                        <td>{row.business_vertical || '—'}</td>
                        <td className="font-mono">{row.part_no || '—'}</td>
                        <td className="font-mono text-right">{row.qty}</td>
                        <td className="font-mono text-right text-accent-green">{formatCurrency(row.tax_paid_value)}</td>
                        <td className="font-mono text-right text-text-secondary">{formatCurrency(row.tax_less_value)}</td>
                      </tr>
                    ))}
                  </tbody>
                  {batchData.length > 0 && (
                    <tfoot>
                      <tr className="bg-bg-elevated font-semibold">
                        <td colSpan={6} className="text-right text-text-muted text-xs pr-4">Totals</td>
                        <td className="font-mono text-right">{batchData.reduce((s, r) => s + parseNum(r.qty), 0).toLocaleString('en-IN')}</td>
                        <td className="font-mono text-right text-accent-green">{formatCurrency(batchData.reduce((s, r) => s + parseNum(r.tax_paid_value), 0))}</td>
                        <td className="font-mono text-right">{formatCurrency(batchData.reduce((s, r) => s + parseNum(r.tax_less_value), 0))}</td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog open={deleteAll} onClose={() => setDeleteAll(false)}
        onConfirm={() => deleteAllMutation.mutate()} loading={deleteAllMutation.isPending}
        title="Delete ALL Sales Data"
        message="This will permanently delete all sales data and upload batches. This cannot be undone."
        confirmLabel="Delete All" />
    </div>
  )
}