import {
  computePreviewMetrics,
  coordsToGeoJsonPolygon,
  geoJsonPolygonToCoords,
  getRegionForCoords,
} from '../src/utils/geometry';
import { extractApiError, formatArea, getInitials } from '../src/utils/formatters';
import {
  MAX_IMAGE_SIZE_BYTES,
  normalizeUploadAsset,
  validateSelectedPlantImage,
} from '../src/utils/imageValidation';
import { loginSchema, signupSchema } from '../src/validations/authSchemas';

describe('GIS Geometry Utilities', () => {
  const sampleCoords = [
    { latitude: 31.4, longitude: 73.04 },
    { latitude: 31.4, longitude: 73.0432 },
    { latitude: 31.4029, longitude: 73.0432 },
    { latitude: 31.4029, longitude: 73.04 },
  ];

  test('converts map coordinates to closed GeoJSON Polygon with [lng, lat] order', () => {
    const geo = coordsToGeoJsonPolygon(sampleCoords);
    expect(geo.type).toBe('Polygon');
    expect(geo.coordinates[0]).toHaveLength(5);
    expect(geo.coordinates[0][0]).toEqual([73.04, 31.4]);
    expect(geo.coordinates[0][4]).toEqual([73.04, 31.4]);

    const back = geoJsonPolygonToCoords(geo);
    expect(back).toHaveLength(4);
    expect(back[0]).toEqual({ latitude: 31.4, longitude: 73.04 });
  });

  test('rejects fewer than 3 vertices', () => {
    expect(coordsToGeoJsonPolygon(sampleCoords.slice(0, 2))).toBeNull();
  });

  test('computes realistic preview metrics in acres, kanals, hectares, and perimeter', () => {
    const m = computePreviewMetrics(sampleCoords);
    expect(m.areaSqm).toBeGreaterThan(90000);
    expect(m.areaSqm).toBeLessThan(110000);
    expect(m.areaAcres).toBeGreaterThan(22);
    expect(m.areaKanals).toBeGreaterThan(180);
    expect(m.perimeterM).toBeGreaterThan(1200);
  });

  test('computes map region bounding coordinates', () => {
    const region = getRegionForCoords(sampleCoords);
    expect(region.latitude).toBeCloseTo(31.40145, 4);
    expect(region.longitude).toBeCloseTo(73.0416, 4);
  });
});

describe('Formatters and Zod Validation Schemas', () => {
  test('formats land area units accurately', () => {
    expect(formatArea(4046.8564224, 'acres')).toBe('1.00 acres');
    expect(formatArea(10000, 'hectares')).toBe('1.00 ha');
    expect(formatArea(505.8570528, 'kanals')).toBe('1.00 kanals');
    expect(getInitials('Muhammad Bilal')).toBe('MB');
  });

  test('extracts FastAPI detail error strings cleanly', () => {
    const msg = extractApiError({
      response: { data: { detail: 'Invalid email/phone or password.' } },
    });
    expect(msg).toBe('Invalid email/phone or password.');
  });

  test('validates login and signup schemas', () => {
    expect(loginSchema.safeParse({ identifier: 'a@b.pk', password: 'secret' }).success).toBe(true);
    expect(loginSchema.safeParse({ identifier: 'a', password: '' }).success).toBe(false);

    const weakSignup = signupSchema.safeParse({
      full_name: 'Ali',
      email: 'ali@example.com',
      phone: '+923001234567',
      password: 'weak',
      confirm_password: 'weak',
      province: 'Punjab',
      district: 'Lahore',
      accept_terms: true,
      accept_privacy: true,
      accept_account_processing: true,
    });
    expect(weakSignup.success).toBe(false);
  });
});

describe('AI Crop Doctor Image Validation', () => {
  test('accepts valid JPEG and PNG plant images within 8 MB', () => {
    const res = validateSelectedPlantImage({
      uri: 'file:///storage/leaf.jpg',
      type: 'image/jpeg',
      fileName: 'leaf.jpg',
      fileSize: 512000,
      width: 800,
      height: 600,
    });
    expect(res.valid).toBe(true);
    expect(normalizeUploadAsset({ uri: 'file:///leaf.png', type: 'image/png', fileName: 'leaf.png' }).type).toBe(
      'image/png',
    );
  });

  test('rejects unsupported file formats, oversized files, and tiny images', () => {
    expect(
      validateSelectedPlantImage({ uri: 'file:///doc.pdf', type: 'application/pdf', fileName: 'doc.pdf' }).valid,
    ).toBe(false);
    expect(
      validateSelectedPlantImage({
        uri: 'file:///huge.jpg',
        type: 'image/jpeg',
        fileSize: MAX_IMAGE_SIZE_BYTES + 100,
      }).valid,
    ).toBe(false);
    expect(
      validateSelectedPlantImage({
        uri: 'file:///tiny.png',
        type: 'image/png',
        width: 32,
        height: 32,
      }).valid,
    ).toBe(false);
  });
});
