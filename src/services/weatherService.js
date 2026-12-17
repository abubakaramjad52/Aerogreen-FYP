import apiClient from './apiClient';

export const weatherService = {
  async getCurrentWeather(lat, lng, locationName = null) {
    const { data } = await apiClient.get('/weather/current', {
      params: { lat, lng, location_name: locationName },
    });
    return data;
  },

  async getForecast(lat, lng, days = 7, locationName = null) {
    const { data } = await apiClient.get('/weather/forecast', {
      params: { lat, lng, days, location_name: locationName },
    });
    return data;
  },
};
