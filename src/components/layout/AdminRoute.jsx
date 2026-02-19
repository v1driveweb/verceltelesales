import { Navigate } from 'react-router-dom'
import { useAuthStore } from '@/store/authStore'

export default function AdminRoute({ children, roles = ['super_admin', 'admin'] }) {
  const { profile } = useAuthStore()

  // If profile not loaded yet, keep showing children (don't flash blank)
  if (!profile) return children

  if (!roles.includes(profile.role)) {
    return <Navigate to="/dashboard" replace />
  }

  return children
}