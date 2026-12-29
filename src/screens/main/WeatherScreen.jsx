// AeroGreen FarmerDesk v1
import ForecastInfo from '../../components/common/ForecastInfo';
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
  const [selected,select]=useState(null);
  const [gpsFailed,gpsError]=useState(false);
  const initialLat=route?.params?.lat;
  const initialLng=route?.params?.lng;
  const initialName=route?.params?.locationName;

  useEffect(()=>{
    const first=initialLat!=null && initialLng!=null
      ? {lat:initialLat,lng:initialLng,name:initialName||'Selected location'}
      : PRESET_CITIES[0];
    select(first);
    gpsError(false);
    loadForecast(first.lat,first.lng,first.name,7);
  },[initialLat,initialLng,initialName,loadForecast]);

  function choose(city){
    gpsError(false);
    select(city);
    return loadForecast(city.lat, city.lng, city.name, 7);
  }

  async function handleUseGps(){
    gpsError(false);
    const pos=await fetchCurrentLocation(true);
    if(!pos){gpsError(true); return;}
    await choose({name:'Current GPS Location',lat:pos.latitude,lng:pos.longitude,gps:true});
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScreenHeader
        title="Weather"
        subtitle="7-day forecast"
        onMenu={route?.name==='GardenWeather'?()=>navigation.getParent()?.openDrawer():undefined}
        onBack={route?.name==='GardenWeather'?undefined:()=>navigation.goBack()}
        rightElement={
          <Pressable accessibilityRole="button" accessibilityLabel="My GPS" onPress={handleUseGps} style={styles.gpsBtn} disabled={gpsLoading}>
            <MapPin size={15} color={colors.primary} />
            <Text style={styles.gpsText}>{gpsLoading ? 'Locating...' : 'My GPS'}</Text>
          </Pressable>
        }
      />

      <ScrollView contentContainerStyle={styles.scroll}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.cityStrip}>
          {PRESET_CITIES.map(city => {
            const active = !gpsFailed && !gpsLoading && selected?.name === city.name;
            return (
              <Pressable
                key={city.name}
                disabled={gpsLoading}
                onPress={() => choose(city)}
                style={[styles.cityChip, active && styles.cityChipActive]}>
                <Text style={[styles.cityText, active && styles.cityTextActive]}>{city.name}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {gpsLoading ? (
          <LoadingState message="Finding your location…" />
        ) : gpsFailed ? (
          <ErrorState title="Location unavailable" message="Allow location access and turn on GPS, or select a city above." onRetry={handleUseGps}/>
        ) : loading || !selected ? (
          <LoadingState message="Updating your forecast…" />
        ) : error || !forecast?.available ? (
          <ErrorState title="Forecast unavailable" message="Check your connection and try again." onRetry={()=>choose(selected)}/>
        ) : (
          <>
            <Card style={styles.heroCard}>
              <View style={styles.rowCenter}>
                <MapPin size={17} color="#DCF3D7"/>
                <Text style={[styles.locTitle,{flex:1,marginLeft:6}]}>{forecast.location_name}</Text>
              </View>
              <View style={styles.heroRow}>
                <Text style={styles.bigTemp}>
                  {forecast.current?.temperature_c != null
                    ? `${Math.round(forecast.current.temperature_c)}°C`
                    : '—'}
                </Text>
                <View style={{flex:1,marginLeft:14}}>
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
              <Text style={styles.sourceText}>{selected.gps?'Your GPS location':'Selected location'}{forecast.current?.observed_at ? ' · '+forecast.current.observed_at.slice(0,16).replace('T',' ')+' local time' : ''}</Text>
            </Card>

            <Text style={styles.sectionTitle}>Next 7 days</Text>
            {(forecast.daily || []).map(day => (
              <Card key={day.date} style={styles.dayCard}>
                <View style={styles.dayRow}>
                  <View style={styles.flex}>
                    <Text style={styles.dayDate}>{day.date}</Text>
                    <Text style={styles.dayCond}>{day.condition}</Text>
                  </View>
                  <View style={styles.rainCol}>
                    <CloudRain size={15} color={colors.secondary} />
                    <Text style={styles.rainText}>
                      {day.rain_probability_pct ?? '—'}% ({day.precipitation_mm ?? '—'} mm)
                    </Text>
                  </View>
                  <View style={styles.tempCol}>
                    <Text style={styles.tempMax}>{day.temp_max_c == null ? '—' : Math.round(day.temp_max_c)+'°'}</Text>
                    <Text style={styles.tempMin}>{day.temp_min_c == null ? '—' : Math.round(day.temp_min_c)+'°'}</Text>
                  </View>
                </View>
              </Card>
            ))}

            <Card style={styles.noteCard}>
              <View style={styles.rowCenter}>
                <CloudSun size={16} color={colors.primary} />
                <Text style={styles.noteTitle}>Garden tip</Text>
              </View>
              <Text style={styles.noteBody}>
                Check local irrigation schedules and wind conditions before planning outdoor work.
              </Text>
            </Card>
            <ForecastInfo/>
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
    minHeight: 44,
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
  locTitle: { ...typography.subtitle, color: colors.white },
  heroRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  bigTemp: { fontSize: 44, fontWeight: '700', color: colors.white },
  cond: { ...typography.subtitle, color: colors.white, marginBottom: 4 },
  metaRow: { flexDirection: 'row', alignItems: 'center', marginTop: 2 },
  heroMeta: { ...typography.caption, color: '#DAECDD', marginLeft: 6 },
  sourceText: { ...typography.micro, color: 'rgba(255,255,255,0.7)', marginTop: spacing.md },
  sectionTitle: { ...typography.h3, color: colors.textPrimary, marginBottom: spacing.md },
  dayCard: { marginBottom: spacing.sm, padding: spacing.md },
  dayRow: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
  dayDate: { ...typography.subtitle, color: colors.textPrimary },
  dayCond: { ...typography.caption, color: colors.textSecondary },
  rainCol: { flexDirection: 'row', alignItems: 'center', marginRight: spacing.md },
  rainText: { ...typography.caption, color: colors.secondary, marginLeft: 4 },
  tempCol: { alignItems: 'flex-end', minWidth: 42 },
  tempMax: { ...typography.subtitle, color: colors.textPrimary },
  tempMin: { ...typography.caption, color: colors.textSecondary },
  noteCard: { marginTop: spacing.md, backgroundColor: colors.softGreen },
  rowCenter: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.xs },
  noteTitle: { ...typography.captionBold, color: colors.primary, marginLeft: spacing.xs },
  noteBody: { ...typography.caption, color: colors.textPrimary },
});

export default WeatherScreen;
