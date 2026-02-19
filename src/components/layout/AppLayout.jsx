import { useState } from 'react'
import { Outlet } from 'react-router-dom'
import Sidebar from './Sidebar'
import TopBar from './TopBar'

export default function AppLayout() {
  const [collapsed, setCollapsed] = useState(false)

  return (
    <div className="min-h-screen bg-bg-primary">
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed(p => !p)} />
      <TopBar sidebarCollapsed={collapsed} />

      {/* Main content */}
      <main
        className={`
          transition-all duration-300 pt-16
          ${collapsed ? 'ml-16' : 'ml-60'}
        `}
      >
        <div className="p-6 animate-in">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
