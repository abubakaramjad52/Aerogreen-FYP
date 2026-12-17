import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const CUSTOM_API_URL_KEY = '@aerogreen/custom_api_base_url';

// Default development host mapping:
// - Android Emulator accesses host machine localhost via 10.0.2.2
// - iOS Simulator accesses host machine localhost via 127.0.0.1
const DEFAULT_DEV_API_URL =
  Platform.OS === 'android'
    ? 'http://10.0.2.2:8000/api/v1'
    : 'http://127.0.0.1:8000/api/v1';

const PRODUCTION_API_URL = 'https://api.aerogreen.example.com/api/v1';

export const APP_VERSION = '1.0.0-fyp40';

export function getDefaultApiBaseUrl() {
  return __DEV__ ? DEFAULT_DEV_API_URL : PRODUCTION_API_URL;
}

export async function getConfiguredApiBaseUrl() {
  if (!__DEV__) {
    return PRODUCTION_API_URL;
  }
  try {
    const custom = await AsyncStorage.getItem(CUSTOM_API_URL_KEY);
    if (custom && (custom.startsWith('http://') || custom.startsWith('https://'))) {
      return custom.replace(/\/+$/, '');
    }
  } catch {
    // Fallback to default dev URL
  }
  return DEFAULT_DEV_API_URL;
}

export async function setCustomApiBaseUrl(url) {
  if (!url || !url.trim()) {
    await AsyncStorage.removeItem(CUSTOM_API_URL_KEY);
    return DEFAULT_DEV_API_URL;
  }
  const normalized = url.trim().replace(/\/+$/, '');
  await AsyncStorage.setItem(CUSTOM_API_URL_KEY, normalized);
  return normalized;
}

// Public open map tile overlays (used with react-native-maps UrlTile so map views work reliably
// even if a Google Maps API key has not been configured yet in local.properties).
export const MAP_TILE_PROVIDERS = {
  standard: {
    urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '© OpenStreetMap contributors',
  },
  satellite: {
    urlTemplate:
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles © Esri — World Imagery',
  },
  hybridLabels: {
    urlTemplate:
      'https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Labels © Esri',
  },
  terrain: {
    urlTemplate: 'https://tile.opentopomap.org/{z}/{x}/{y}.png',
    attribution: '© OpenTopoMap (CC-BY-SA)',
  },
};
