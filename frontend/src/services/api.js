import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 60000,
  headers: {
    'Content-Type': 'application/json',
  },
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('qubitra_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status
    const url = error.config?.url || ''
    if (
      status === 401 &&
      !url.includes('/auth/login') &&
      !url.includes('/auth/register') &&
      !url.includes('/auth/guest')
    ) {
      localStorage.removeItem('qubitra_token')
      window.dispatchEvent(new Event('qubitra:unauthorized'))
    }
    const message =
      error.response?.data?.error ||
      error.message ||
      'An unexpected network error occurred.'
    return Promise.reject(new Error(message))
  }
)

export default api
