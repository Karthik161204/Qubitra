import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Eye, EyeOff, LogIn, UserCheck } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

export default function Login() {
  const { login, loginAsGuest } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const registeredMessage = location.state?.registeredMessage || ''

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    if (!email.trim() || !password) {
      setError('Please enter both your email address and password.')
      return
    }
    try {
      setLoading(true)
      await login(email.trim(), password)
      navigate('/', { replace: true })
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleGuest = async () => {
    setError('')
    try {
      setLoading(true)
      await loginAsGuest()
      navigate('/', { replace: true })
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F5F6F8] px-4 py-8">
      <div className="w-full max-w-md rounded-md border border-[#E1E5EA] bg-white p-6">
        <div className="mb-6 flex items-center gap-3 border-b border-[#E1E5EA] pb-4">
          <div className="flex h-9 w-9 items-center justify-center rounded bg-[#18212F] text-sm font-semibold text-white">
            QE
          </div>
          <div>
            <h1 className="text-base font-semibold text-[#202B38]">
              QUBITRA — Quantum Entropy Intelligence Platform
            </h1>
            <p className="text-xs text-[#687586]">
              Sign in to access your quantum experiments and reports
            </p>
          </div>
        </div>

        {registeredMessage && (
          <div className="mb-4 rounded border border-[#27835B]/40 bg-[#27835B]/10 px-3 py-2 text-xs text-[#27835B]">
            {registeredMessage}
          </div>
        )}

        {error && (
          <div className="mb-4 rounded border border-[#C14F4F]/40 bg-[#C14F4F]/5 px-3 py-2 text-xs text-[#C14F4F]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#202B38]">
              Email Address
            </label>
            <input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="researcher@university.edu"
              className="mt-1 w-full rounded border border-[#E1E5EA] px-3 py-2 text-xs text-[#202B38] focus:border-[#315B85] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#202B38]">
              Password
            </label>
            <div className="relative mt-1">
              <input
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full rounded border border-[#E1E5EA] px-3 py-2 pr-9 text-xs text-[#202B38] focus:border-[#315B85] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute inset-y-0 right-2 flex items-center text-[#687586] hover:text-[#202B38]"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex w-full items-center justify-center gap-2 rounded bg-[#315B85] px-4 py-2 text-xs font-medium text-white hover:bg-[#274a6d] disabled:opacity-60"
          >
            <LogIn className="h-3.5 w-3.5" />
            {loading ? 'Signing in...' : 'Login'}
          </button>
        </form>

        <div className="my-4 flex items-center gap-3 text-[11px] text-[#687586]">
          <div className="h-px flex-1 bg-[#E1E5EA]" />
          <span>OR</span>
          <div className="h-px flex-1 bg-[#E1E5EA]" />
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={handleGuest}
          className="inline-flex w-full items-center justify-center gap-2 rounded border border-[#E1E5EA] bg-[#F5F6F8] px-4 py-2 text-xs font-medium text-[#202B38] hover:bg-[#E1E5EA]/60 disabled:opacity-60"
        >
          <UserCheck className="h-3.5 w-3.5 text-[#537A78]" />
          Explore as Guest
        </button>

        <p className="mt-5 text-center text-xs text-[#687586]">
          Do not have an account?{' '}
          <Link to="/register" className="font-medium text-[#315B85] hover:underline">
            Create an Account
          </Link>
        </p>
      </div>
    </div>
  )
}
