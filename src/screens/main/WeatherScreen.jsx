import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CloudRain, CloudSun, Droplets, MapPin, Wind } from 'lucide-react-native';
import { Card } from '../../components/common/Card';
import { ScreenHeader } from '../../components/common/ScreenHeader';
import { ErrorState, LoadingState } from '../../components/common/StateViews';
import { useLocation } from '../../hooks/useLocation';
import { useWeather } from '../../hooks/useWeather';
import { colors, radii, spacing, typography } from '../../theme';

const PRESET_CITIES = [
  { name: 'Faisalabad', lat: 31.418, lng: 73.0791 },
  { name: 'Lahore', lat: 31.5204, lng: 74.3587 },
  { name: 'Multan', lat: 30.1575, lng: 71.5249 },
  { name: 'Islamabad', lat: 33.6844, lng: 73.0479 },
  { name: 'Hyderabad', lat: 25.396, lng: 68.3578 },
  { name: 'Peshawar', lat: 34.0151, lng: 71.5249 },
];

export function WeatherScreen({ navigation, route }) {
  const { forecast, loading, error, loadForecast } = useWeather();
  const { fetchCurrentLocation, loading: gpsLoading } = useLocation();
  const [selectedCity, setSelectedCity] = useState(
    route?.params?.locationName || PRESET_CITIES[0].name,
  );

  const initialLat = route?.params?.lat ?? PRESET_CITIES[0].lat;
  const initialLng = route?.params?.lng ?? PRESET_CITIES[0].lng;
  const initialLocationName = route?.params?.locationName || PRESET_CITIES[0].name;

  useEffect(() => {
    loadForecast(initialLat, initialLng, initialLocationName, 7);
  }, [initialLat, initialLng, initialLocationName, loadForecast]);

  async function handleUseGps() {
    const pos = await fetchCurrentLocation();
    if (pos) {
      setSelectedCity('Current GPS Location');
      loadForecast(pos.latitude, pos.longitude, 'Current GPS Location', 7);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScreenHeader
        title="Weather Forecast"
        subtitle="7-day agricultural outlook"
        onBack={() => navigation.goBack()}
        rightElement={
          <Pressable onPress={handleUseGps} style={styles.gpsBtn} disabled={gpsLoading}>
            <MapPin size={15} color={colors.primary} />
            <Text style={styles.gpsText}>{gpsLoading ? 'Locating...' : 'My GPS'}</Text>
          </Pressable>
        }
      />

      <ScrollView contentContainerStyle={styles.scroll}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.cityStrip}>
          {PRESET_CITIES.map(city => {
            const active = selectedCity === city.name;
            return (
              <Pressable
                key={city.name}
                onPress={() => {
                  setSelectedCity(city.name);
                  loadForecast(city.lat, city.lng, city.name, 7);
                }}
                style={[styles.cityChip, active && styles.cityChipActive]}>
                <Text style={[styles.cityText, active && styles.cityTextActive]}>{city.name}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {loading ? (
          <LoadingState message="Fetching live Open-Meteo weather..." />
        ) : error ? (
          <ErrorState
            message={error}
            onRetry={() => loadForecast(PRESET_CITIES[0].lat, PRESET_CITIES[0].lng, selectedCity, 7)}
          />
        ) : !forecast?.available ? (
          <ErrorState
            title="Weather Unavailable"
            message={forecast?.message || 'Unable to connect to Open-Meteo right now.'}
          />
        ) : (
          <>
            <Card style={styles.heroCard}>
              <Text style={styles.locTitle}>{forecast.location_name}</Text>
              <View style={styles.heroRow}>
                <Text style={styles.bigTemp}>
                  {forecast.current?.temperature_c != null
                    ? `${Math.round(forecast.current.temperature_c)}°C`
                    : '—'}
                </Text>
                <View>
                  <Text style={styles.cond}>{forecast.current?.condition}</Text>
                  <View style={styles.metaRow}>
                    <Droplets size={14} color={colors.sage} />
                    <Text style={styles.heroMeta}>
                      Humidity {forecast.current?.humidity_pct ?? '—'}%
                    </Text>
                  </View>
                  <View style={styles.metaRow}>
                    <Wind size={14} color={colors.sage} />
                    <Text style={styles.heroMeta}>
                      Wind {forecast.current?.wind_speed_kmh ?? '—'} km/h
                    </Text>
                  </View>
                </View>
              </View>
              <Text style={styles.sourceText}>Data source: {forecast.source}</Text>
            </Card>

            <Text style={styles.sectionTitle}>7-Day Daily Forecast</Text>
            {(forecast.daily || []).map(day => (
              <Card key={day.date} style={styles.dayCard}>
                <View style={styles.dayRow}>
                  <View style={styles.flex}>
                    <Text style={styles.dayDate}>{day.date}</Text>
                    <Text style={styles.dayCond}>{day.condition}</Text>
                  </View>
                  <View style={styles.rainCol}>
                    <CloudRain size={15} color={colors.info} />
                    <Text style={styles.rainText}>
                      {day.rain_probability_pct ?? 0}% ({day.precipitation_mm ?? 0} mm)
                    </Text>
                  </View>
                  <View style={styles.tempCol}>
                    <Text style={styles.tempMax}>{Math.round(day.temp_max_c ?? 0)}°</Text>
                    <Text style={styles.tempMin}>{Math.round(day.temp_min_c ?? 0)}°</Text>
                  </View>
                </View>
              </Card>
            ))}

            <Card style={styles.noteCard}>
              <View style={styles.rowCenter}>
                <CloudSun size={16} color={colors.primary} />
                <Text style={styles.noteTitle}>Agricultural Planning Note</Text>
              </View>
              <Text style={styles.noteBody}>
                Weather data is retrieved live from Open-Meteo (CC-BY-4.0). Always verify local canal
                irrigation schedules and wind conditions before pesticide spraying.
              </Text>
            </Card>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xxxl },
  gpsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.softGreen,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radii.round,
  },
  gpsText: { ...typography.captionBold, color: colors.primary, marginLeft: 4 },
  cityStrip: { marginBottom: spacing.lg },
  cityChip: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radii.round,
    marginRight: spacing.sm,
  },
  cityChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  cityText: { ...typography.caption, color: colors.textPrimary },
  cityTextActive: { color: colors.white, fontWeight: '600' },
  heroCard: { backgroundColor: colors.primary, marginBottom: spacing.lg },
  locTitle: { ...typography.subtitle, color: colors.sage, marginBottom: spacing.xs },
  heroRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  bigTemp: { fontSize: 44, fontWeight: '700', color: colors.white },
  cond: { ...typography.subtitle, color: colors.white, marginBottom: 4 },
  metaRow: { flexDirection: 'row', alignItems: 'center', marginTop: 2 },
  heroMeta: { ...typography.caption, color: colors.sage, marginLeft: 6 },
  sourceText: { ...typography.micro, color: 'rgba(255,255,255,0.7)', marginTop: spacing.md },
  sectionTitle: { ...typography.h3, color: colors.textPrimary, marginBottom: spacing.md },
  dayCard: { marginBottom: spacing.sm, padding: spacing.md },
  dayRow: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
  dayDate: { ...typography.subtitle, color: colors.textPrimary },
  dayCond: { ...typography.caption, color: colors.textSecondary },
  rainCol: { flexDirection: 'row', alignItems: 'center', marginRight: spacing.md },
  rainText: { ...typography.caption, color: colors.info, marginLeft: 4 },
  tempCol: { alignItems: 'flex-end', minWidth: 42 },
  tempMax: { ...typography.subtitle, color: colors.textPrimary },
  tempMin: { ...typography.caption, color: colors.textSecondary },
  noteCard: { marginTop: spacing.md, backgroundColor: colors.softGreen },
  rowCenter: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.xs },
  noteTitle: { ...typography.captionBold, color: colors.primary, marginLeft: spacing.xs },
  noteBody: { ...typography.caption, color: colors.textPrimary },
});

export default WeatherScreen;
