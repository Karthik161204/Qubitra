import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronDown, LogOut, Menu, User } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

export default function Topbar({ title, breadcrumb, backendOnline, onMenuClick }) {
  const { user, isGuest, logout } = useAuth()
  const [menuOpen, setMenuOpen] = useState(false)
  const navigate = useNavigate()

  const today = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })

  const handleLogout = async () => {
    setMenuOpen(false)
    await logout()
    navigate('/login', { replace: true })
  }

  return (
    <header className="flex h-14 shrink-0 items-center justify-between border-b border-[#E1E5EA] bg-white px-4 lg:px-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onMenuClick}
          className="rounded border border-[#E1E5EA] p-1.5 text-[#202B38] hover:bg-[#F5F6F8] lg:hidden"
          aria-label="Open navigation"
        >
          <Menu className="h-4 w-4" />
        </button>
        <div>
          <div className="text-[11px] font-medium text-[#687586]">
            Platform / {breadcrumb}
          </div>
          <h1 className="text-base font-semibold leading-tight text-[#202B38]">
            {title}
          </h1>
        </div>
      </div>

      <div className="flex items-center gap-3 text-xs">
        <div className="hidden items-center gap-2 rounded border border-[#E1E5EA] bg-[#F5F6F8] px-2.5 py-1 sm:flex">
          <span
            className={`h-2 w-2 rounded-full ${
              backendOnline === null
                ? 'bg-[#C58A32]'
                : backendOnline
                ? 'bg-[#27835B]'
                : 'bg-[#C14F4F]'
            }`}
          />
          <span className="font-medium text-[#202B38]">
            {backendOnline === null
              ? 'Checking API...'
              : backendOnline
              ? 'Backend Connected'
              : 'Backend Offline'}
          </span>
        </div>
        <span className="hidden text-[#687586] md:inline">{today}</span>

        {user && (
          <div className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              className="flex items-center gap-2 rounded border border-[#E1E5EA] bg-white px-2.5 py-1 text-left hover:bg-[#F5F6F8]"
            >
              <User className="h-3.5 w-3.5 text-[#315B85]" />
              <span className="max-w-[120px] truncate font-medium text-[#202B38]">
                {user.full_name}
              </span>
              {isGuest && (
                <span className="rounded bg-[#C58A32]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#C58A32]">
                  GUEST
                </span>
              )}
              <ChevronDown className="h-3 w-3 text-[#687586]" />
            </button>

            {menuOpen && (
              <>
                <div
                  className="fixed inset-0 z-10"
                  onClick={() => setMenuOpen(false)}
                />
                <div className="absolute right-0 z-20 mt-1.5 w-56 rounded-md border border-[#E1E5EA] bg-white p-2 shadow-sm">
                  <div className="border-b border-[#E1E5EA] px-2 py-1.5">
                    <div className="truncate text-xs font-semibold text-[#202B38]">
                      {user.full_name}
                    </div>
                    <div className="truncate text-[11px] text-[#687586]">
                      {user.email}
                    </div>
                  </div>
                  <div className="mt-1 space-y-0.5">
                    {!isGuest && (
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false)
                          navigate('/settings')
                        }}
                        className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-xs text-[#202B38] hover:bg-[#F5F6F8]"
                      >
                        <User className="h-3.5 w-3.5 text-[#687586]" />
                        Profile &amp; Settings
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-xs text-[#C14F4F] hover:bg-[#C14F4F]/10"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      {isGuest ? 'Exit Guest Session' : 'Logout'}
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </header>
  )
}
