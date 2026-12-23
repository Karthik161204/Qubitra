import { NavLink } from 'react-router-dom'
import {
  Activity,
  Binary,
  Cpu,
  FileBarChart2,
  FlaskConical,
  History,
  LayoutDashboard,
  Settings,
  SlidersHorizontal,
  X,
} from 'lucide-react'

const navItems = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/workbench', label: 'Quantum Workbench', icon: Cpu },
  { to: '/bitstream', label: 'Bitstream Explorer', icon: Binary },
  { to: '/statistics', label: 'Statistical Laboratory', icon: Activity },
  { to: '/noise', label: 'Noise Laboratory', icon: FlaskConical },
  { to: '/correction', label: 'Correction & Utilities', icon: SlidersHorizontal },
  { to: '/history', label: 'Experiment History', icon: History },
  { to: '/reports', label: 'Reports & Diagnostics', icon: FileBarChart2 },
  { to: '/settings', label: 'Settings', icon: Settings },
]

export default function Sidebar({ open, onClose }) {
  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-30 bg-black/40 lg:hidden"
          onClick={onClose}
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-[#18212F] text-slate-200 transition-transform duration-200 lg:static lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-14 items-center justify-between border-b border-slate-700/60 px-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded bg-[#315B85] text-xs font-semibold text-white">
              QE
            </div>
            <div>
              <div className="text-sm font-semibold leading-tight text-white">
                Quantum Entropy
              </div>
              <div className="text-[11px] text-slate-400">
                Intelligence Platform
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 space-y-0.5 overflow-y-auto px-2.5 py-3">
          {navItems.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={onClose}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 rounded px-3 py-2 text-[13px] font-medium transition-colors ${
                    isActive
                      ? 'bg-[#315B85] text-white'
                      : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                <span>{item.label}</span>
              </NavLink>
            )
          })}
        </nav>

        <div className="border-t border-slate-700/60 px-4 py-3 text-[11px] text-slate-400">
          <div className="font-medium text-slate-300">QRNG Research Suite</div>
          <div>Qiskit 2.x • SciPy • SQLite</div>
        </div>
      </aside>
    </>
  )
}
