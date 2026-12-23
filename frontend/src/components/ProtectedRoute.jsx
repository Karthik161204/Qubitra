import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import LoadingState from './LoadingState'

export default function ProtectedRoute({ children, disallowGuest = false }) {
  const { isAuthenticated, isGuest, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F6F8] p-6">
        <div className="w-full max-w-sm">
          <LoadingState message="Verifying authentication session..." />
        </div>
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  if (disallowGuest && isGuest) {
    return (
      <div className="rounded-md border border-[#E1E5EA] bg-white p-6 text-xs text-[#202B38]">
        <h3 className="text-sm font-semibold text-[#202B38]">
          Restricted for Guest Sessions
        </h3>
        <p className="mt-1.5 text-[#687586]">
          Private account settings are available only to registered users. Register or sign in to access this section.
        </p>
      </div>
    )
  }

  return children
}
