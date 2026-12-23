import api from './api'

export const experimentService = {
  async getDashboard() {
    const { data } = await api.get('/experiments/dashboard')
    return data
  },

  async list(params = {}) {
    const { data } = await api.get('/experiments', { params })
    return data
  },

  async getById(id) {
    const { data } = await api.get(`/experiments/${id}`)
    return data.experiment
  },

  async getBitstream(id, params = {}) {
    const { data } = await api.get(`/experiments/${id}/bitstream`, { params })
    return data
  },

  async compare(experimentIds) {
    const { data } = await api.post('/experiments/compare', {
      experiment_ids: experimentIds,
    })
    return data.experiments
  },

  async rerun(id) {
    const { data } = await api.post(`/experiments/${id}/rerun`)
    return data.experiment
  },

  async remove(id) {
    const { data } = await api.delete(`/experiments/${id}`)
    return data
  },
}
