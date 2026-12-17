import apiClient from './apiClient';

export const notificationService = {
  async listNotifications(params = {}) {
    const { data } = await apiClient.get('/notifications', { params });
    return data;
  },

  async markAsRead(notificationId) {
    const { data } = await apiClient.patch(`/notifications/${notificationId}/read`);
    return data;
  },

  async markAllRead() {
    const { data } = await apiClient.post('/notifications/read-all');
    return data;
  },
};
