export function extractApiError(error, fallback = 'Something went wrong. Please try again.') {
  if (!error) {
    return fallback;
  }
  const data = error?.response?.data;
  if (typeof data?.detail === 'string') {
    return data.detail;
  }
  if (data?.detail?.message) {
    const issues = Array.isArray(data.detail.issues) ? data.detail.issues.join(' ') : '';
    return issues ? `${data.detail.message} ${issues}` : data.detail.message;
  }
  if (Array.isArray(data?.detail) && data.detail.length > 0) {
    return data.detail
      .map(item => item.msg || item.message)
      .filter(Boolean)
      .join('. ');
  }
  if (error.message === 'Network Error' || error.code === 'ECONNABORTED') {
    return 'Cannot reach the AeroGreen backend server. Verify the server is running and network settings are correct.';
  }
  return error.message || fallback;
}

export function formatArea(areaSqm, unit = 'acres') {
  if (areaSqm == null || Number.isNaN(Number(areaSqm))) {
    return '—';
  }
  const sqm = Number(areaSqm);
  switch (unit) {
    case 'hectares':
      return `${(sqm / 10000).toFixed(2)} ha`;
    case 'kanals':
      return `${(sqm / 505.8570528).toFixed(2)} kanals`;
    case 'marlas':
      return `${(sqm / 25.29285264).toFixed(1)} marlas`;
    case 'sqm':
      return `${Math.round(sqm).toLocaleString()} m²`;
    case 'acres':
    default:
      return `${(sqm / 4046.8564224).toFixed(2)} acres`;
  }
}

export function formatDateShort(isoString) {
  if (!isoString) {
    return '—';
  }
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) {
    return String(isoString);
  }
  return d.toLocaleDateString('en-PK', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatCategoryLabel(raw) {
  if (!raw) {
    return 'Unknown';
  }
  return String(raw)
    .replace(/_/g, ' ')
    .replace(/\b\w/g, char => char.toUpperCase());
}

export function getInitials(name) {
  if (!name) {
    return 'AG';
  }
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
