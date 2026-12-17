const EARTH_RADIUS_M = 6378137;
const SQM_PER_HECTARE = 10000;
const SQM_PER_ACRE = 4046.8564224;
const SQM_PER_KANAL = 505.8570528;
const SQM_PER_MARLA = 25.29285264;

const toRad = deg => (deg * Math.PI) / 180;

// Convert React Native Maps [{ latitude, longitude }] to RFC 7946 GeoJSON Polygon ([lng, lat]).
export function coordsToGeoJsonPolygon(points) {
  if (!Array.isArray(points) || points.length < 3) {
    return null;
  }
  const ring = points.map(p => [Number(p.longitude), Number(p.latitude)]);
  const first = ring[0];
  const last = ring[ring.length - 1];
  if (first[0] !== last[0] || first[1] !== last[1]) {
    ring.push([first[0], first[1]]);
  }
  return {
    type: 'Polygon',
    coordinates: [ring],
  };
}

// Convert GeoJSON Polygon ([lng, lat]) to React Native Maps [{ latitude, longitude }] without closing duplicate.
export function geoJsonPolygonToCoords(geojson) {
  const ring = geojson?.coordinates?.[0];
  if (!Array.isArray(ring) || ring.length < 3) {
    return [];
  }
  const pts = ring.map(([lng, lat]) => ({
    latitude: Number(lat),
    longitude: Number(lng),
  }));
  if (
    pts.length > 1 &&
    pts[0].latitude === pts[pts.length - 1].latitude &&
    pts[0].longitude === pts[pts.length - 1].longitude
  ) {
    pts.pop();
  }
  return pts;
}

export function haversineDistanceMeters(p1, p2) {
  const dLat = toRad(p2.latitude - p1.latitude);
  const dLng = toRad(p2.longitude - p1.longitude);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(p1.latitude)) *
      Math.cos(toRad(p2.latitude)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return 2 * EARTH_RADIUS_M * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Fast spherical excess preview for live drawing HUD; authoritative values always come from PostGIS backend.
export function computePreviewMetrics(points) {
  if (!Array.isArray(points) || points.length < 3) {
    return {
      areaSqm: 0,
      areaAcres: 0,
      areaHectares: 0,
      areaKanals: 0,
      areaMarlas: 0,
      perimeterM: 0,
    };
  }

  let total = 0;
  let perimeterM = 0;
  for (let i = 0; i < points.length; i++) {
    const p1 = points[i];
    const p2 = points[(i + 1) % points.length];
    perimeterM += haversineDistanceMeters(p1, p2);
    total +=
      toRad(p2.longitude - p1.longitude) *
      (2 + Math.sin(toRad(p1.latitude)) + Math.sin(toRad(p2.latitude)));
  }
  const areaSqm = Math.abs((total * EARTH_RADIUS_M * EARTH_RADIUS_M) / 2);

  return {
    areaSqm,
    areaHectares: areaSqm / SQM_PER_HECTARE,
    areaAcres: areaSqm / SQM_PER_ACRE,
    areaKanals: areaSqm / SQM_PER_KANAL,
    areaMarlas: areaSqm / SQM_PER_MARLA,
    perimeterM,
  };
}

export function getRegionForCoords(points, paddingFactor = 1.6) {
  if (!points || points.length === 0) {
    return {
      latitude: 31.418,
      longitude: 73.0791,
      latitudeDelta: 0.05,
      longitudeDelta: 0.05,
    };
  }
  let minLat = points[0].latitude;
  let maxLat = points[0].latitude;
  let minLng = points[0].longitude;
  let maxLng = points[0].longitude;
  for (const p of points) {
    if (p.latitude < minLat) minLat = p.latitude;
    if (p.latitude > maxLat) maxLat = p.latitude;
    if (p.longitude < minLng) minLng = p.longitude;
    if (p.longitude > maxLng) maxLng = p.longitude;
  }
  const latDelta = Math.max((maxLat - minLat) * paddingFactor, 0.004);
  const lngDelta = Math.max((maxLng - minLng) * paddingFactor, 0.004);
  return {
    latitude: (minLat + maxLat) / 2,
    longitude: (minLng + maxLng) / 2,
    latitudeDelta: latDelta,
    longitudeDelta: lngDelta,
  };
}
