import apiClient from './apiClient';

export const scenarioService = {
  async preview(id, plan, signal) {
    return (await apiClient.post(`/scenarios/${id}/preview`, plan, { signal })).data;
  },
  async save(id, plan) {
    return (await apiClient.post(`/scenarios/${id}/save`, plan)).data;
  },
  async history(offset = 0) {
    return (await apiClient.get('/scenarios', { params: { offset } })).data;
  },
  async get(id) {
    return (await apiClient.get(`/scenarios/${id}`)).data;
  },
};
