import api from './apiClient';
const root = '/gardens';
export const gardenService = {
  async layout(id) {
    return (await api.get(root + '/' + id + '/layout')).data;
  },
  async plan(id, body) {
    return (await api.post(root + '/' + id + '/layout/preview', body)).data;
  },
  async storePlan(id, body) {
    return (await api.put(root + '/' + id + '/layout', body)).data;
  },
  async deletePlan(id, revision) {
    return (await api.delete(root + '/' + id + '/layout', { params: { revision } })).data;
  },
  async week(lat, lon) {
    return (await api.post(root + '/locate/week', { lat, lon })).data;
  },
  async nearby(lat, lon) {
    return (await api.post(root + '/locate/nearby', { lat, lon })).data.place;
  },
  async list(q, offset) {
    return (await api.get(root, { params: { q, offset } })).data;
  },
  async cities(id, q) {
    return (await api.get(root + '/' + id + '/cities', { params: { q } })).data;
  },
  async matches(id, version, city) {
    return (await api.post(root + '/' + id + '/recommendations', { version, city })).data;
  },
  async get(id) {
    return (await api.get(root + '/' + id)).data;
  },
  async preview(payload) {
    return (await api.post(root + '/preview', payload)).data;
  },
  async save(id, body) {
    return (await (id ? api.put(root + '/' + id, body) : api.post(root, body))).data;
  },
  async remove(id, version) {
    return (await api.delete(root + '/' + id, { params: { version } })).data;
  },
};
