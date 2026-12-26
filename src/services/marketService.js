import api from './apiClient';

const root = '/market';
const request = async (method, path, data, params) =>
  (await api.request({ method, url: root + path, data, params, timeout: 45000 })).data;
export const market = {
  list: (path, params) => request('get', '/' + path, undefined, params),
  detail: (id, own) => request('get', (own ? '/mine/' : '/listings/') + id),
  publish: (id, body) => request(id ? 'put' : 'post', id ? '/mine/' + id : '/mine', body),
  sold: (id) => request('post', '/mine/' + id + '/sold'),
  remove: (id) => request('delete', '/mine/' + id),
  contact: (id) => request('get', '/listings/' + id + '/contact'),
  save: (id, save) => request(save ? 'put' : 'delete', '/listings/' + id + '/save'),
  report: (id, reason) => request('post', '/listings/' + id + '/report', { reason }),
  moderate: (id) => request('delete', '/listings/' + id),
  dismiss: (id, reporter) => request('delete', '/reports/' + id + '/' + reporter),
};
