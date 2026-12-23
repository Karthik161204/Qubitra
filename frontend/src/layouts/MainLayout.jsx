import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import Sidebar from '../components/Sidebar'
import Topbar from '../components/Topbar'
import { useAuth } from '../context/AuthContext'
import { quantumService } from '../services/quantumService'

const routeMeta = {
  '/': { title: 'Research Dashboard', breadcrumb: 'Dashboard' },
  '/workbench': { title: 'Quantum Experiment Workbench', breadcrumb: 'Quantum Workbench' },
  '/bitstream': { title: 'Bitstream Explorer', breadcrumb: 'Bitstream Explorer' },
  '/statistics': { title: 'Statistical Randomness Laboratory', breadcrumb: 'Statistical Laboratory' },
  '/noise': { title: 'Quantum Noise Laboratory', breadcrumb: 'Noise Laboratory' },
  '/correction': { title: 'Correction & Utility Centre', breadcrumb: 'Correction & Utilities' },
  '/history': { title: 'Experiment History & Reproducibility', breadcrumb: 'Experiment History' },
  '/reports': { title: 'Reports & Diagnostics', breadcrumb: 'Reports & Diagnostics' },
  '/settings': { title: 'Platform Settings & Environment', breadcrumb: 'Settings' },
}

export default function MainLayout({ children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [backendOnline, setBackendOnline] = useState(null)
  const { isGuest } = useAuth()
  const location = useLocation()

  const meta = routeMeta[location.pathname] || {
    title: 'Quantum Entropy Intelligence Platform',
    breadcrumb: 'Workspace',
  }

  useEffect(() => {
    let active = true
    const checkHealth = async () => {
      try {
        await quantumService.getHealth()
        if (active) setBackendOnline(true)
      } catch {
        if (active) setBackendOnline(false)
      }
    }
    checkHealth()
    const timer = setInterval(checkHealth, 30000)
    return () => {
      active = false
      clearInterval(timer)
    }
  }, [])

  return (
    <div className="flex min-h-screen bg-[#F5F6F8]">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          title={meta.title}
          breadcrumb={meta.breadcrumb}
          backendOnline={backendOnline}
          onMenuClick={() => setSidebarOpen(true)}
        />
        <main className="flex-1 p-4 lg:p-6">
          <div className="mx-auto max-w-7xl space-y-5">
            {isGuest && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#C58A32]/40 bg-[#C58A32]/10 px-3.5 py-2 text-xs text-[#202B38]">
                <span>
                  <strong>Guest / Demo Session:</strong> Experiments generated here are isolated to this guest session and are not saved to a registered account.
                </span>
                <Link to="/register" className="font-medium text-[#315B85] hover:underline">
                  Create Account
                </Link>
              </div>
            )}
            {children}
          </div>
        </main>
      </div>
    </div>
  )
}
