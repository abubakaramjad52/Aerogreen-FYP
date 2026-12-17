import { useCallback, useState } from 'react';
import { fieldService } from '../services/fieldService';
import { extractApiError } from '../utils/formatters';

export function useFields() {
  const [fields, setFields] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const fetchFields = useCallback(async (params = {}) => {
    setLoading(true);
    setError(null);
    try {
      const data = await fieldService.listFields(params);
      setFields(data);
      return data;
    } catch (err) {
      setError(extractApiError(err, 'Unable to load your saved fields.'));
      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  return { fields, setFields, loading, error, fetchFields };
}

export default useFields;
