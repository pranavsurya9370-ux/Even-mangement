import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { apiRequest } from '../services/api'

const ConfigContext = createContext(null)

const FALLBACK_CONFIG = {
  app_name: import.meta.env.VITE_APP_NAME || 'Event Manager',
  institution_name: 'College Event Portal',
  departments: [],
  categories: [],
  academic_years: [],
}

export function ConfigProvider({ children }) {
  const [config, setConfig] = useState(FALLBACK_CONFIG)

  const refreshConfig = useCallback(async () => {
    try {
      const data = await apiRequest('/settings/public')
      setConfig({
        app_name: data.app_name || FALLBACK_CONFIG.app_name,
        institution_name: data.institution_name || FALLBACK_CONFIG.institution_name,
        departments: Array.isArray(data.departments) ? data.departments : [],
        categories: Array.isArray(data.categories) ? data.categories : [],
        academic_years: Array.isArray(data.academic_years) ? data.academic_years : [],
      })
    } catch {
      // keep fallback if API temporarily unavailable
    }
  }, [])

  useEffect(() => {
    refreshConfig()
  }, [refreshConfig])

  return (
    <ConfigContext.Provider value={{ config, refreshConfig }}>
      {children}
    </ConfigContext.Provider>
  )
}

export function useConfig() {
  const ctx = useContext(ConfigContext)
  if (!ctx) throw new Error('useConfig must be used within ConfigProvider')
  return ctx
}
