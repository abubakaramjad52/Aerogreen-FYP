import apiClient from './apiClient';

export const userService = {
  async getProfile() {
    const { data } = await apiClient.get('/users/me');
    return data;
  },

  async updateProfile(payload) {
    const { data } = await apiClient.patch('/users/me', payload);
    return data;
  },

  async changePassword(payload) {
    const { data } = await apiClient.post('/users/me/change-password', payload);
    return data;
  },

  async getPreferences() {
    const { data } = await apiClient.get('/users/me/preferences');
    return data;
  },

  async updatePreferences(payload) {
    const { data } = await apiClient.patch('/users/me/preferences', payload);
    return data;
  },

  async getDashboardSummary(params = {}) {
    const { data } = await apiClient.get('/dashboard/summary', { params });
    return data;
  },
};
