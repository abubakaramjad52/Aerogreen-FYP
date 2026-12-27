import { useState } from 'react';
import { PermissionsAndroid, Platform } from 'react-native';
import Geolocation from '@react-native-community/geolocation';

export function useLocation() {
  const [location, setLocation] = useState(null);
  const [loading, setLoading] = useState(false);
  const [permissionStatus, setPermissionStatus] = useState('unknown');
  const [error, setError] = useState(null);

  async function requestLocationPermission() {
    if (Platform.OS === 'ios') {
      setPermissionStatus('granted');
      return true;
    }
    try {
      const granted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        {
          title: 'AeroGreen Location Permission',
          message:
            'AeroGreen uses your device GPS to center the GIS map on your farm and fetch hyper-local weather.',
          buttonPositive: 'Allow',
          buttonNegative: 'Deny',
        },
      );
      const ok = granted === PermissionsAndroid.RESULTS.GRANTED;
      setPermissionStatus(ok ? 'granted' : 'denied');
      return ok;
    } catch {
      setPermissionStatus('denied');
      return false;
    }
  }

  async function fetchCurrentLocation(fresh = false) {
    setLoading(true);
    setError(null);
    const allowed = await requestLocationPermission();
    if (!allowed) {
      setLoading(false);
      setError('Location permission denied. You can still pan and zoom the map manually.');
      return null;
    }

    return new Promise(resolve => {
      Geolocation.getCurrentPosition(
        pos => {
          const next = {
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
            accuracy: pos.coords.accuracy,
            timestamp: pos.timestamp,
          };
          setLocation(next);
          setLoading(false);
          resolve(next);
        },
        err => {
          setLoading(false);
          setError(
            err.code === 1
              ? 'Location permission denied. Navigate the map manually.'
              : 'GPS signal unavailable right now. Ensure device location is enabled or pan the map manually.',
          );
          resolve(null);
        },
        { enableHighAccuracy: true, timeout: 12000, maximumAge: fresh === true ? 0 : 10000 },
      );
    });
  }

  return {
    location,
    loading,
    permissionStatus,
    error,
    fetchCurrentLocation,
  };
}

export default useLocation;
