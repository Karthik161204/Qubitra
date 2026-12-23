import api from './api'

export const analysisService = {
  async validateBitstream(payload) {
    const { data } = await api.post('/analysis/validate', payload)
    return data.analysis
  },

  async compareClassical(payload) {
    const { data } = await api.post('/analysis/compare-classical', payload)
    return data
  },

  async applyExtraction(payload) {
    const { data } = await api.post('/processing/extract', payload)
    return data
  },

  async generateIntegers(payload) {
    const { data } = await api.post('/processing/integers', payload)
    return data.result
  },

  async generateHex(payload) {
    const { data } = await api.post('/processing/hex', payload)
    return data.result
  },
}
