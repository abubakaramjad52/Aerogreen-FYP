import apiClient from './apiClient';

export const fieldService = {
  async listFields(params = {}) {
    const { data } = await apiClient.get('/fields', { params });
    return data;
  },

  async getField(fieldId) {
    const { data } = await apiClient.get(`/fields/${fieldId}`);
    return data;
  },

  async createField(payload) {
    const { data } = await apiClient.post('/fields', payload);
    return data;
  },

  async updateField(fieldId, payload) {
    const { data } = await apiClient.patch(`/fields/${fieldId}`, payload);
    return data;
  },

  async deleteField(fieldId, hardDelete = false) {
    const { data } = await apiClient.delete(`/fields/${fieldId}`, {
      params: { hard_delete: hardDelete },
    });
    return data;
  },

  async addBoundaryVersion(fieldId, payload) {
    const { data } = await apiClient.post(`/fields/${fieldId}/boundaries`, payload);
    return data;
  },

  async listBoundaryVersions(fieldId) {
    const { data } = await apiClient.get(`/fields/${fieldId}/boundaries`);
    return data;
  },

  async listFieldAnalyses(fieldId) {
    const { data } = await apiClient.get(`/fields/${fieldId}/analyses`);
    return data;
  },

  async listCrops() {
    const { data } = await apiClient.get('/crops');
    return data;
  },

  async listSeasons(params = {}) {
    const { data } = await apiClient.get('/crop-seasons', { params });
    return data;
  },

  async createSeason(payload) {
    const { data } = await apiClient.post('/crop-seasons', payload);
    return data;
  },

  async updateSeason(seasonId, payload) {
    const { data } = await apiClient.patch(`/crop-seasons/${seasonId}`, payload);
    return data;
  },
};
