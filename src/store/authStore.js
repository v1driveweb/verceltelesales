import { create } from 'zustand'
import { supabase } from '@/lib/supabase'

// NO persist middleware - profile always fetched fresh from Supabase
// This prevents stale role/profile showing from a previous user's session

export const useAuthStore = create((set, get) => ({
  user: null,
  profile: null,
  session: null,
  loading: true,

  setSession: (session) => set({ session, user: session?.user ?? null }),
  setProfile: (profile) => set({ profile }),
  setLoading: (loading) => set({ loading }),

  fetchProfile: async (userId) => {
    try {
      const { data } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle()
      if (data) set({ profile: data })
      return data
    } catch (e) {
      return null
    }
  },

  signIn: async (email, password) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw error
    return data
  },

  signOut: async () => {
    set({ user: null, profile: null, session: null, loading: false })
    await supabase.auth.signOut()
    window.location.replace('/login')
  },

  isAdmin: () => ['super_admin', 'admin'].includes(get().profile?.role),
  isSuperAdmin: () => get().profile?.role === 'super_admin',
  isTeamLeader: () => get().profile?.role === 'team_leader',
  isStaff: () => get().profile?.role === 'staff',
  role: () => get().profile?.role,
}))