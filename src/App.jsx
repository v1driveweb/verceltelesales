import { useEffect } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/store/authStore'

import AppLayout from '@/components/layout/AppLayout'
import AuthLayout from '@/components/layout/AuthLayout'
import LoginPage from '@/pages/auth/LoginPage'
import DashboardPage from '@/pages/dashboard/DashboardPage'
import CallsPage from '@/pages/calls/CallsPage'
import FollowUpsPage from '@/pages/calls/FollowUpsPage'
import TrackerPage from '@/pages/tracker/TrackerPage'
import PartiesPage from '@/pages/masters/PartiesPage'
import StaffPage from '@/pages/masters/StaffPage'
import CategoriesPage from '@/pages/masters/CategoriesPage'
import CitiesPage from '@/pages/masters/CitiesPage'
import SalesPage from '@/pages/sales/SalesPage'
import ReportsPage from '@/pages/reports/ReportsPage'
import NotFoundPage from '@/pages/NotFoundPage'
import ProtectedRoute from '@/components/layout/ProtectedRoute'
import AdminRoute from '@/components/layout/AdminRoute'
import SplashScreen from '@/components/layout/SplashScreen'

export default function App() {
  const { setSession, setProfile, fetchProfile, setLoading, loading } = useAuthStore()

  useEffect(() => {
    setProfile(null)
    setLoading(true)

    const timeout = setTimeout(() => setLoading(false), 3000)

    supabase.auth.getSession()
      .then(({ data: { session } }) => {
        clearTimeout(timeout)
        setSession(session)
        if (session?.user) {
          fetchProfile(session.user.id).finally(() => setLoading(false))
        } else {
          setLoading(false)
        }
      })
      .catch(() => { clearTimeout(timeout); setLoading(false) })

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        // TOKEN_REFRESHED and INITIAL_SESSION — just update session, never touch profile
        if (event === 'TOKEN_REFRESHED' || event === 'INITIAL_SESSION') {
          setSession(session)
          return
        }

        if (event === 'SIGNED_OUT') {
          setProfile(null)
          setSession(null)
          setLoading(false)
          return
        }

        if (event === 'SIGNED_IN') {
          const currentProfile = useAuthStore.getState().profile
          setSession(session)

          // Same user already loaded — don't clear, don't re-fetch
          if (currentProfile && currentProfile.id === session?.user?.id) {
            setLoading(false)
            return
          }

          // Different user or fresh login — fetch profile
          setProfile(null)
          if (session?.user) {
            await fetchProfile(session.user.id).catch(() => null)
          }
          setLoading(false)
        }
      }
    )

    return () => { subscription.unsubscribe(); clearTimeout(timeout) }
  }, [])

  if (loading) return <SplashScreen />

  return (
    <Routes>
      <Route element={<AuthLayout />}>
        <Route path="/login" element={<LoginPage />} />
      </Route>

      <Route element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/calls" element={<CallsPage />} />
        <Route path="/followups" element={<FollowUpsPage />} />
        <Route path="/tracker" element={<AdminRoute roles={['super_admin','admin','team_leader']}><TrackerPage /></AdminRoute>} />
        <Route path="/sales" element={<AdminRoute roles={['super_admin','admin']}><SalesPage /></AdminRoute>} />
        <Route path="/reports" element={<AdminRoute roles={['super_admin','admin','team_leader']}><ReportsPage /></AdminRoute>} />
        <Route path="/masters/parties"    element={<AdminRoute><PartiesPage /></AdminRoute>} />
        <Route path="/masters/staff"      element={<AdminRoute><StaffPage /></AdminRoute>} />
        <Route path="/masters/categories" element={<AdminRoute><CategoriesPage /></AdminRoute>} />
        <Route path="/masters/cities"     element={<AdminRoute><CitiesPage /></AdminRoute>} />
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}