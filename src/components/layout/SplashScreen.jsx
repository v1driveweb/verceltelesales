import { useEffect, useState } from 'react'

export default function SplashScreen() {
  const [progress, setProgress] = useState(0)

  useEffect(() => {
    const interval = setInterval(() => {
      setProgress(p => (p >= 90 ? 90 : p + 10))
    }, 200)
    return () => clearInterval(interval)
  }, [])

  return (
    <div style={{
      position: 'fixed', inset: 0,
      background: '#0B1220',
      display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center', gap: 24,
    }}>
      {/* Logo */}
      <div style={{
        width: 64, height: 64, borderRadius: 16,
        background: 'rgba(59,130,246,0.1)',
        border: '1px solid rgba(59,130,246,0.3)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>
        <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
          <path d="M6 8C6 6.9 6.9 6 8 6H24C25.1 6 26 6.9 26 8V20C26 21.1 25.1 22 24 22H18L13 27V22H8C6.9 22 6 21.1 6 20V8Z"
            stroke="#3B82F6" strokeWidth="2" strokeLinejoin="round"/>
          <circle cx="11" cy="14" r="1.5" fill="#3B82F6"/>
          <circle cx="16" cy="14" r="1.5" fill="#3B82F6"/>
          <circle cx="21" cy="14" r="1.5" fill="#3B82F6"/>
        </svg>
      </div>

      <div style={{ textAlign: 'center' }}>
        <h1 style={{ color: '#F1F5F9', fontSize: 22, fontWeight: 700, margin: 0, fontFamily: 'Outfit, sans-serif' }}>
          TeleSales Pro
        </h1>
        <p style={{ color: '#64748B', fontSize: 13, margin: '6px 0 0', fontFamily: 'Outfit, sans-serif' }}>
          Loading your workspace…
        </p>
      </div>

      {/* Progress bar */}
      <div style={{
        width: 180, height: 3,
        background: '#1E2D45', borderRadius: 99, overflow: 'hidden',
      }}>
        <div style={{
          height: '100%', borderRadius: 99,
          background: '#3B82F6',
          width: `${progress}%`,
          transition: 'width 0.2s ease',
        }} />
      </div>
    </div>
  )
}
