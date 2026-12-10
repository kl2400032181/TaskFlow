import axios from 'axios'
import { getStoredToken } from './tokenStorage'

const baseURL =
  import.meta.env.VITE_API_URL?.trim() || 'http://localhost:5000/api'

const api = axios.create({
  baseURL,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
})

api.interceptors.request.use((config) => {
  const token = getStoredToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

export default api
