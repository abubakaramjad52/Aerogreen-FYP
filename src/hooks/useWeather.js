import { useCallback, useRef, useState } from 'react';
import { weatherService } from '../services/weatherService';
import { extractApiError } from '../utils/formatters';

export function useWeather() {
  const request = useRef(0);
  const [forecast, setForecast] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const loadForecast = useCallback(async (lat, lng, locationName = null, days = 7) => {
    const id = ++request.current;
    setLoading(true);
    setError(null);
    try {
      const data = await weatherService.getForecast(lat, lng, days, locationName);
      if (request.current !== id) return null;
      setForecast(data);
      return data;
    } catch (err) {
      if (request.current !== id) return null;
      setError(extractApiError(err, 'Unable to load weather forecast.'));
      return null;
    } finally {
      if (request.current === id) setLoading(false);
    }
  }, []);

  return { forecast, loading, error, loadForecast };
}

export default useWeather;
