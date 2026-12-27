import { activeOwner, remember, invalidate } from './planCache';
import { syncReminders } from './growthService';
import api from './apiClient';
const root = '/gardens';
export const gardenService = {
  async history(id, offset) {
    return (await api.get(root + '/' + id + '/watering/history', { params: { offset } })).data;
  },
  async water(id, body, save = false) {
    const url = root + '/' + id + '/watering';
    const result = (await (save ? api.put(url, body) : api.post(url, body))).data;
    syncReminders().catch(() => {});
    return result;
  },
  async layout(id) {
    const owner = activeOwner();
    const data = (await api.get(root + '/' + id + '/layout')).data;
    await remember(owner, id, data).catch(() => {});
    return data;
  },
  async plan(id, body) {
    return (await api.post(root + '/' + id + '/layout/preview', body)).data;
  },
  async storePlan(id, body) {
    const owner = activeOwner();
    const result = (await api.put(root + '/' + id + '/layout', body)).data;
    await remember(owner, id, null).catch(() => {});
    syncReminders().catch(() => {});
    return result;
  },
  async deletePlan(id, revision) {
    const owner = activeOwner();
    const result = (await api.delete(root + '/' + id + '/layout', { params: { revision } })).data;
    await remember(owner, id, null).catch(() => {});
    syncReminders().catch(() => {});
    return result;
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
  async indoor(row, room) {
    return (
      await api.post(root + '/' + row.id + '/recommendations', { version: row.version, room })
    ).data;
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
    const owner = activeOwner();
    const result = (await (id ? api.put(root + '/' + id, body) : api.post(root, body))).data;
    if (id) {
      await invalidate(owner, id).catch(() => {});
      if (result.layout_update && owner === activeOwner())
        await gardenService.layout(id).catch(() => {});
      syncReminders().catch(() => {});
    }
    return result;
  },
  async remove(id, version) {
    const owner = activeOwner();
    const result = (await api.delete(root + '/' + id, { params: { version } })).data;
    await invalidate(owner, id).catch(() => {});
    return result;
  },
};
