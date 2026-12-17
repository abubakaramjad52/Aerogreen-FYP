import apiClient from './apiClient';

export const taskService = {
  async listTasks(params = {}) {
    const { data } = await apiClient.get('/tasks', { params });
    return data;
  },

  async getTask(taskId) {
    const { data } = await apiClient.get(`/tasks/${taskId}`);
    return data;
  },

  async createTask(payload) {
    const { data } = await apiClient.post('/tasks', payload);
    return data;
  },

  async updateTask(taskId, payload) {
    const { data } = await apiClient.patch(`/tasks/${taskId}`, payload);
    return data;
  },

  async deleteTask(taskId) {
    const { data } = await apiClient.delete(`/tasks/${taskId}`);
    return data;
  },
};
