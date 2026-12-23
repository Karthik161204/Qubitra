import { createContext, useContext, useEffect, useState } from 'react'
import { authService } from '../services/authService'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    const initAuth = async () => {
      const token = localStorage.getItem('qubitra_token')
      if (!token) {
        if (active) setLoading(false)
        return
      }
      try {
        const me = await authService.me()
        if (active) setUser(me)
      } catch {
        localStorage.removeItem('qubitra_token')
        if (active) setUser(null)
      } finally {
        if (active) setLoading(false)
      }
    }
    initAuth()

    const handleUnauthorized = () => {
      setUser(null)
    }
    window.addEventListener('qubitra:unauthorized', handleUnauthorized)
    return () => {
      active = false
      window.removeEventListener('qubitra:unauthorized', handleUnauthorized)
    }
  }, [])

  const login = async (email, password) => {
    const res = await authService.login({ email, password })
    localStorage.setItem('qubitra_token', res.token)
    setUser(res.user)
    return res.user
  }

  const register = async (payload) => {
    return authService.register(payload)
  }

  const loginAsGuest = async () => {
    const res = await authService.guestLogin()
    localStorage.setItem('qubitra_token', res.token)
    setUser(res.user)
    return res.user
  }

  const logout = async () => {
    try {
      await authService.logout()
    } catch {
      // Ignore network errors during logout cleanup
    } finally {
      localStorage.removeItem('qubitra_token')
      setUser(null)
    }
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        isGuest: Boolean(user?.is_guest),
        login,
        register,
        loginAsGuest,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider')
  }
  return ctx
}
