import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Eye, EyeOff, UserPlus } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

export default function Register() {
  const { register } = useAuth()
  const navigate = useNavigate()

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (fullName.trim().length < 2) {
      setError('Full Name must be at least 2 characters.')
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.')
      return
    }
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      setError('Password must be at least 8 characters and include at least one letter and one number.')
      return
    }
    if (password !== confirmPassword) {
      setError('Password and Confirm Password do not match.')
      return
    }

    try {
      setLoading(true)
      await register({
        full_name: fullName.trim(),
        email: email.trim(),
        password,
        confirm_password: confirmPassword,
      })
      navigate('/login', {
        replace: true,
        state: {
          registeredMessage: 'Account created successfully. Please log in with your credentials.',
        },
      })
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
              Create QUBITRA Account
            </h1>
            <p className="text-xs text-[#687586]">
              Register to save and manage your private quantum experiments
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-4 rounded border border-[#C14F4F]/40 bg-[#C14F4F]/5 px-3 py-2 text-xs text-[#C14F4F]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#202B38]">
              Full Name
            </label>
            <input
              type="text"
              autoComplete="name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="A. Researcher"
              className="mt-1 w-full rounded border border-[#E1E5EA] px-3 py-2 text-xs text-[#202B38] focus:border-[#315B85] focus:outline-none"
            />
          </div>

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
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min 8 chars, letters & numbers"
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

          <div>
            <label className="block text-xs font-medium text-[#202B38]">
              Confirm Password
            </label>
            <input
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter your password"
              className="mt-1 w-full rounded border border-[#E1E5EA] px-3 py-2 text-xs text-[#202B38] focus:border-[#315B85] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex w-full items-center justify-center gap-2 rounded bg-[#315B85] px-4 py-2 text-xs font-medium text-white hover:bg-[#274a6d] disabled:opacity-60"
          >
            <UserPlus className="h-3.5 w-3.5" />
            {loading ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-[#687586]">
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-[#315B85] hover:underline">
            Sign in here
          </Link>
        </p>
      </div>
    </div>
  )
}
