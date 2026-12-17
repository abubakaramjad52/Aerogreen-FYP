import apiClient from './apiClient';

export const mapService = {
  async validatePolygon(geometry) {
    const { data } = await apiClient.post('/gis/validate-polygon', { geometry });
    return data;
  },

  async calculatePolygonMetrics(geometry) {
    const { data } = await apiClient.post('/gis/polygon-metrics', { geometry });
    return data;
  },

  async searchLocation(query) {
    const { data } = await apiClient.get('/gis/search-location', {
      params: { q: query },
    });
    return data;
  },
};
