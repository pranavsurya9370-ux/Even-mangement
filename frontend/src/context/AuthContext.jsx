import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { apiRequest, getStoredToken, setStoredToken } from '../services/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [needsAdminSetup, setNeedsAdminSetup] = useState(false)

  const checkSession = useCallback(async () => {
    try {
      const setup = await apiRequest('/auth/setup-status')
      setNeedsAdminSetup(Boolean(setup.needs_admin_setup))
    } catch {
      // ignore if server is unreachable; handled on pages
    }

    const token = getStoredToken()
    if (!token) {
      setUser(null)
      setLoading(false)
      return
    }

    try {
      const data = await apiRequest('/auth/me')
      setUser(data.user)
    } catch {
      setStoredToken(null)
      setUser(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    checkSession()
  }, [checkSession])

  const login = async (email, password) => {
    const data = await apiRequest('/auth/login', {
      method: 'POST',
      body: { email, password },
    })
    setStoredToken(data.token)
    setUser(data.user)
    return data.user
  }

  const registerStudent = async (payload) => {
    const data = await apiRequest('/auth/register', {
      method: 'POST',
      body: payload,
    })
    setStoredToken(data.token)
    setUser(data.user)
    return data.user
  }

  const setupAdmin = async (payload) => {
    const data = await apiRequest('/auth/setup-admin', {
      method: 'POST',
      body: payload,
    })
    setStoredToken(data.token)
    setUser(data.user)
    setNeedsAdminSetup(false)
    return data.user
  }

  const logout = async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST' })
    } catch {
      // clear local token regardless
    }
    setStoredToken(null)
    setUser(null)
  }

  const refreshUser = async () => {
    const data = await apiRequest('/auth/me')
    setUser(data.user)
  }

  const isStaff = user?.role === 'admin' || user?.role === 'coordinator'
  const isAdmin = user?.role === 'admin'
  const isStudent = user?.role === 'student'

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        needsAdminSetup,
        isStaff,
        isAdmin,
        isStudent,
        login,
        registerStudent,
        setupAdmin,
        logout,
        refreshUser,
        checkSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
