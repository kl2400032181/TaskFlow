import { useCallback, useEffect, useMemo, useState } from 'react'
import api from '../../lib/api'
import {
  clearStoredToken,
  getStoredToken,
  setStoredToken,
} from '../../lib/tokenStorage'
import AuthContext from './AuthContext'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [isLoading, setIsLoading] = useState(() => Boolean(getStoredToken()))

  useEffect(() => {
    let active = true
    const token = getStoredToken()

    if (!token) {
      return () => {
        active = false
      }
    }

    api
      .get('/auth/me')
      .then(({ data }) => {
        if (!data?.user) {
          throw new Error('The server returned an invalid session response.')
        }
        if (active) {
          setUser(data.user)
        }
      })
      .catch((error) => {
        if (!active) {
          return
        }
        if (error.response?.status === 401) {
          clearStoredToken()
        }
        setUser(null)
      })
      .finally(() => {
        if (active) {
          setIsLoading(false)
        }
      })

    return () => {
      active = false
    }
  }, [])

  const login = useCallback(async (credentials) => {
    const { data } = await api.post('/auth/login', credentials)
    if (!data?.token || !data?.user) {
      throw new Error('The server returned an invalid login response.')
    }
    setStoredToken(data.token)
    setUser(data.user)
    return data.user
  }, [])

  const register = useCallback(async (details) => {
    const { data } = await api.post('/auth/register', details)
    if (!data?.token || !data?.user) {
      throw new Error('The server returned an invalid registration response.')
    }
    setStoredToken(data.token)
    setUser(data.user)
    return data.user
  }, [])

  const logout = useCallback(() => {
    clearStoredToken()
    setUser(null)
  }, [])

  const value = useMemo(
    () => ({ user, isLoading, login, register, logout }),
    [user, isLoading, login, register, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
