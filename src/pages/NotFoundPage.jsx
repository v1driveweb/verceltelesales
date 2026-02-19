import { useNavigate } from 'react-router-dom'
export default function NotFoundPage() {
  const navigate = useNavigate()
  return (
    <div className="min-h-screen bg-bg-primary flex items-center justify-center">
      <div className="text-center">
        <div className="text-8xl font-bold text-bg-elevated font-mono">404</div>
        <h1 className="text-2xl font-bold text-text-primary mt-4">Page not found</h1>
        <p className="text-text-muted mt-2">This page doesn't exist</p>
        <button onClick={() => navigate('/dashboard')} className="btn-primary mt-6 mx-auto">
          Go to Dashboard
        </button>
      </div>
    </div>
  )
}
