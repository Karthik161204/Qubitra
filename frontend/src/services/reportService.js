import api from './api'

export const reportService = {
  async getDiagnostics(id) {
    const { data } = await api.get(`/reports/${id}/diagnostics`)
    return data.diagnostics
  },

  getPdfUrl(id) {
    const base = import.meta.env.VITE_API_BASE_URL || '/api'
    const token = localStorage.getItem('qubitra_token') || ''
    return `${base}/reports/${id}/pdf?token=${encodeURIComponent(token)}`
  },

  getCsvUrl(id, type = 'summary') {
    const base = import.meta.env.VITE_API_BASE_URL || '/api'
    const token = localStorage.getItem('qubitra_token') || ''
    return `${base}/reports/${id}/csv?type=${encodeURIComponent(type)}&token=${encodeURIComponent(token)}`
  },

  getJsonUrl(id) {
    const base = import.meta.env.VITE_API_BASE_URL || '/api'
    const token = localStorage.getItem('qubitra_token') || ''
    return `${base}/reports/${id}/json?token=${encodeURIComponent(token)}`
  },
}
