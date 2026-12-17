import { useCallback, useState } from 'react';
import { weatherService } from '../services/weatherService';
import { extractApiError } from '../utils/formatters';

export function useWeather() {
  const [forecast, setForecast] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const loadForecast = useCallback(async (lat, lng, locationName = null, days = 7) => {
    setLoading(true);
    setError(null);
    try {
      const data = await weatherService.getForecast(lat, lng, days, locationName);
      setForecast(data);
      return data;
    } catch (err) {
      setError(extractApiError(err, 'Unable to load weather forecast.'));
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  return { forecast, loading, error, loadForecast };
}

export default useWeather;
