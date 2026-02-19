import { useQuery } from '@tanstack/react-query'
import { Phone, TrendingUp, ShoppingCart, Clock, Users, Award } from 'lucide-react'
import { useAuthStore } from '@/store/authStore'
import { supabase } from '@/lib/supabase'
import { getTodayISO, formatNumber, CALL_STATUS_META, getInitials } from '@/lib/utils'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, PieChart, Pie } from 'recharts'

function getMonthRange() {
  const now = new Date()
  const from = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`
  return { from, to: getTodayISO() }
}

function useTodayStats() {
  const { profile, isAdmin } = useAuthStore()
  return useQuery({
    queryKey: ['dashboard-today', profile?.id],
    queryFn: async () => {
      let q = supabase.from('call_logs').select('status').eq('log_date', getTodayISO())
      if (!isAdmin() && profile?.role !== 'team_leader') q = q.eq('staff_id', profile.id)
      const { data } = await q
      const counts = { total: data?.length || 0, called: 0, interested: 0, order_placed: 0, callback: 0 }
      data?.forEach(r => {
        if (r.status !== 'not_called') counts.called++
        if (r.status === 'interested') counts.interested++
        if (r.status === 'order_placed') counts.order_placed++
        if (r.status === 'callback') counts.callback++
      })
      counts.coverage = counts.total > 0 ? Math.round((counts.called / counts.total) * 100) : 0
      return counts
    },
    refetchInterval: 30_000,
  })
}

function useStaffPerformance() {
  const { isAdmin } = useAuthStore()
  return useQuery({
    queryKey: ['staff-perf-today'],
    enabled: isAdmin(),
    queryFn: async () => {
      const { data } = await supabase.from('v_daily_staff_summary').select('*')
        .eq('log_date', getTodayISO()).order('coverage_pct', { ascending: false }).limit(10)
      return data || []
    },
    refetchInterval: 30_000,
  })
}

function useMonthlyStats() {
  const { isAdmin } = useAuthStore()
  const { from, to } = getMonthRange()
  return useQuery({
    queryKey: ['monthly-stats', from],
    enabled: isAdmin(),
    queryFn: async () => {
      const { data: calls } = await supabase.from('call_logs').select('status')
        .gte('log_date', from).lte('log_date', to)
      const totalCalls = calls?.length || 0
      const interested = calls?.filter(c => c.status === 'interested').length || 0
      const orders = calls?.filter(c => c.status === 'order_placed').length || 0
      const statusMap = {}
      calls?.forEach(c => { statusMap[c.status] = (statusMap[c.status] || 0) + 1 })
      const pieData = Object.entries(statusMap)
        .filter(([k]) => k !== 'not_called')
        .map(([k, v]) => ({
          name: CALL_STATUS_META[k]?.label || k, value: v,
          fill: { interested:'#10B981',order_placed:'#06B6D4',callback:'#F59E0B',not_interested:'#EF4444',no_response:'#64748B',busy:'#8B5CF6' }[k] || '#64748B'
        })).sort((a, b) => b.value - a.value)
      const responseRate = totalCalls > 0 ? Math.round(((interested + orders) / totalCalls) * 100) : 0
      return { totalCalls, interested, orders, pieData, responseRate }
    },
    refetchInterval: 60_000,
  })
}

function useMyProgress() {
  const { profile, isAdmin } = useAuthStore()
  return useQuery({
    queryKey: ['my-progress', profile?.id],
    enabled: !!profile?.id && !isAdmin(),
    queryFn: async () => {
      const [{ count: assigned }, { data: called }] = await Promise.all([
        supabase.from('party_assignments').select('*', { count: 'exact', head: true })
          .eq('staff_id', profile.id).eq('is_active', true),
        supabase.from('call_logs').select('status')
          .eq('staff_id', profile.id).eq('log_date', getTodayISO())
      ])
      const calledCount = called?.filter(c => c.status !== 'not_called').length || 0
      return {
        assigned: assigned || 0, called: calledCount,
        interested: called?.filter(c => c.status === 'interested').length || 0,
        orders: called?.filter(c => c.status === 'order_placed').length || 0,
      }
    },
    refetchInterval: 15_000,
  })
}

function KpiCard({ icon: Icon, label, value, sub, color = 'text-accent-blue', bg = 'bg-accent-blue/10' }) {
  return (
    <div className="stat-card">
      <div className="flex items-center justify-between">
        <span className="stat-label">{label}</span>
        <div className={`w-8 h-8 rounded-lg ${bg} flex items-center justify-center`}>
          <Icon size={15} className={color} />
        </div>
      </div>
      <div className="stat-value">{value ?? '—'}</div>
      {sub && <div className="text-xs text-text-muted mt-0.5">{sub}</div>}
    </div>
  )
}

const TT = { background: '#131929', border: '1px solid #1E2D45', borderRadius: 8, fontSize: 12 }

export default function DashboardPage() {
  const { profile, isAdmin } = useAuthStore()
  const { data: stats = {} } = useTodayStats()
  const { data: staffPerf = [] } = useStaffPerformance()
  const { data: monthly = {} } = useMonthlyStats()
  const { data: myProgress = {} } = useMyProgress()

  const h = new Date().getHours()
  const greeting = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
  const name = profile?.full_name?.split(' ')[0] || ''

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div>
          <h1 className="page-title">{greeting}, {name} 👋</h1>
          <p className="page-subtitle">{isAdmin() ? 'Team overview' : 'Your daily progress'}</p>
        </div>
        <div className="flex items-center gap-2 text-xs text-accent-green bg-accent-green/10 border border-accent-green/20 rounded-lg px-3 py-2">
          <span className="live-dot" /> Live
        </div>
      </div>

      {isAdmin() && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiCard icon={Phone} label="Calls Today" value={formatNumber(stats.called)} sub={`of ${formatNumber(stats.total)} assigned`} />
            <KpiCard icon={TrendingUp} label="Coverage" value={`${stats.coverage ?? 0}%`} sub="today" color="text-accent-green" bg="bg-accent-green/10" />
            <KpiCard icon={ShoppingCart} label="Orders Today" value={formatNumber(stats.order_placed)} color="text-accent-cyan" bg="bg-accent-cyan/10" />
            <KpiCard icon={Clock} label="Callbacks" value={formatNumber(stats.callback)} color="text-accent-amber" bg="bg-accent-amber/10" />
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiCard icon={Phone} label="Calls This Month" value={formatNumber(monthly.totalCalls)} sub="total logged" />
            <KpiCard icon={Award} label="Interested" value={formatNumber(monthly.interested)} sub="positive responses" color="text-accent-green" bg="bg-accent-green/10" />
            <KpiCard icon={ShoppingCart} label="Orders (Month)" value={formatNumber(monthly.orders)} color="text-accent-cyan" bg="bg-accent-cyan/10" />
            <KpiCard icon={TrendingUp} label="Response Rate" value={`${monthly.responseRate ?? 0}%`} sub="interested + orders" color="text-accent-purple" bg="bg-accent-purple/10" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {staffPerf.length > 0 && (
              <div className="card p-5 lg:col-span-2">
                <h3 className="font-semibold text-text-primary mb-1">Staff Coverage — Today</h3>
                <p className="text-xs text-text-muted mb-4">{staffPerf.length} active staff</p>
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={staffPerf} barSize={22}>
                    <XAxis dataKey="staff_name" tick={{ fill:'#64748B', fontSize:11 }} axisLine={false} tickLine={false} tickFormatter={n => n.split(' ')[0]} />
                    <YAxis domain={[0,100]} tick={{ fill:'#64748B', fontSize:11 }} axisLine={false} tickLine={false} tickFormatter={v => `${v}%`} />
                    <Tooltip contentStyle={TT} formatter={v => [`${v}%`,'Coverage']} />
                    <Bar dataKey="coverage_pct" radius={[4,4,0,0]}>
                      {staffPerf.map((e,i) => <Cell key={i} fill={e.coverage_pct>=80?'#10B981':e.coverage_pct>=50?'#F59E0B':'#EF4444'} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
            {monthly.pieData?.length > 0 && (
              <div className="card p-5">
                <h3 className="font-semibold text-text-primary mb-1">Customer Response</h3>
                <p className="text-xs text-text-muted mb-3">This month</p>
                <div className="flex justify-center">
                  <PieChart width={150} height={150}>
                    <Pie data={monthly.pieData} cx={70} cy={70} innerRadius={40} outerRadius={65} dataKey="value" paddingAngle={3}>
                      {monthly.pieData.map((e,i) => <Cell key={i} fill={e.fill} />)}
                    </Pie>
                    <Tooltip contentStyle={TT} />
                  </PieChart>
                </div>
                <div className="space-y-1.5 mt-2">
                  {monthly.pieData.map(item => (
                    <div key={item.name} className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full" style={{ background: item.fill }} />
                        <span className="text-text-secondary">{item.name}</span>
                      </div>
                      <span className="font-mono font-semibold text-text-primary">{item.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {staffPerf.length > 0 && (
            <div className="card overflow-hidden">
              <div className="flex items-center justify-between px-5 py-4 border-b border-bg-border">
                <h3 className="font-semibold text-text-primary flex items-center gap-2">
                  <Award size={16} className="text-accent-amber" /> Live Leaderboard
                </h3>
                <span className="text-xs text-text-muted">{new Date().toLocaleDateString('en-IN')}</span>
              </div>
              <div className="table-wrapper">
                <table className="data-table">
                  <thead>
                    <tr><th>#</th><th>Salesman</th><th>Assigned</th><th>Called</th><th>Coverage</th><th>Interested</th><th>Orders</th><th>Callbacks</th></tr>
                  </thead>
                  <tbody>
                    {staffPerf.map((s, i) => (
                      <tr key={s.staff_id}>
                        <td><span className="font-mono font-bold text-sm">{i===0?'🥇':i===1?'🥈':i===2?'🥉':`#${i+1}`}</span></td>
                        <td>
                          <div className="flex items-center gap-2">
                            <div className="w-7 h-7 rounded-full bg-accent-blue/20 text-accent-blue text-xs font-bold flex items-center justify-center">
                              {getInitials(s.staff_name||'')}
                            </div>
                            <span className="text-text-primary font-medium text-sm">{s.staff_name}</span>
                          </div>
                        </td>
                        <td className="font-mono">{s.total_assigned}</td>
                        <td className="font-mono text-accent-blue">{s.total_called}</td>
                        <td>
                          <div className="flex items-center gap-2">
                            <div className="w-16 h-1.5 bg-bg-elevated rounded-full overflow-hidden">
                              <div className={`h-full rounded-full ${Number(s.coverage_pct)>=80?'bg-accent-green':Number(s.coverage_pct)>=50?'bg-accent-amber':'bg-accent-red'}`}
                                style={{ width:`${s.coverage_pct}%` }} />
                            </div>
                            <span className="font-mono text-xs">{s.coverage_pct}%</span>
                          </div>
                        </td>
                        <td className="font-mono text-accent-green">{s.interested}</td>
                        <td className="font-mono text-accent-cyan">{s.order_placed}</td>
                        <td className="font-mono text-accent-amber">{s.callback}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {!isAdmin() && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <KpiCard icon={Users} label="Assigned" value={formatNumber(myProgress.assigned)} sub="total parties" color="text-text-primary" bg="bg-bg-elevated" />
            <KpiCard icon={Phone} label="Called Today" value={formatNumber(myProgress.called)} sub={`of ${myProgress.assigned}`} />
            <KpiCard icon={TrendingUp} label="Interested" value={formatNumber(myProgress.interested)} color="text-accent-green" bg="bg-accent-green/10" />
            <KpiCard icon={ShoppingCart} label="Orders" value={formatNumber(myProgress.orders)} color="text-accent-cyan" bg="bg-accent-cyan/10" />
          </div>
          <div className="card p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold text-text-primary">Today's Progress</h3>
              <span className="text-sm font-bold text-accent-green">
                {myProgress.assigned > 0 ? Math.round((myProgress.called / myProgress.assigned) * 100) : 0}%
              </span>
            </div>
            <div className="h-3 bg-bg-elevated rounded-full overflow-hidden">
              <div className="h-full bg-accent-green rounded-full transition-all duration-700"
                style={{ width: myProgress.assigned > 0 ? `${(myProgress.called/myProgress.assigned)*100}%` : '0%' }} />
            </div>
            <div className="flex justify-between text-xs text-text-muted mt-2">
              <span>{(myProgress.assigned||0)-(myProgress.called||0)} remaining</span>
              <span>{myProgress.called} called</span>
            </div>
          </div>
          {!myProgress.called && (
            <div className="card p-8 text-center">
              <Phone size={28} className="mx-auto text-accent-blue mb-3" />
              <p className="font-semibold text-text-primary">Ready to start calling!</p>
              <p className="text-sm text-text-muted mt-1">Go to <b>My Calls</b> to begin.</p>
            </div>
          )}
        </>
      )}
    </div>
  )
}