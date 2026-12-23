import api from './api'

export const quantumService = {
  async getHealth() {
    const { data } = await api.get('/health')
    return data
  },

  async getBackends() {
    const { data } = await api.get('/quantum/backends')
    return data.backends
  },

  async previewCircuit(qubitCount) {
    const { data } = await api.post('/quantum/circuit', {
      qubit_count: Number(qubitCount),
    })
    return data
  },

  async executeExperiment(payload) {
    const { data } = await api.post('/quantum/execute', payload)
    return data.experiment
  },

  async generateClassical(length, seed = null) {
    const { data } = await api.post('/quantum/classical', {
      length: Number(length),
      seed: seed !== '' && seed !== null ? Number(seed) : null,
    })
    return data.classical
  },

  async runNoiseComparison(payload) {
    const { data } = await api.post('/noise/compare', payload)
    return data
  },
}
