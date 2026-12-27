import AsyncStorage from '@react-native-async-storage/async-storage';
import { activeOwner } from '../../services/planCache';
import ForecastInfo from '../../components/common/ForecastInfo';
import React, { useEffect, useState } from 'react';
import { View, Text, ActivityIndicator } from 'react-native';
import { gardenService } from '../../services/gardenService';
import { s, Btn, problem } from './GardenUI';

export default function GardenWeek({ lat, lon, place, automatic }) {
  const [attempt, retry] = useState(0);
  const [week, setWeek] = useState(null);
  const [error, fail] = useState('');
  const enabled = automatic || attempt > 0;
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    setWeek(null);
    fail('');
    const user = activeOwner(),
      key = 'ag:lastWeek6:' + user;
    const point = Number(lat).toFixed(3) + ',' + Number(lon).toFixed(3);
    gardenService
      .week(Number(lat), Number(lon))
      .then((data) => {
        if (live) {
          setWeek(data);
          if (user) AsyncStorage.setItem(key, JSON.stringify({ point, data })).catch(() => {});
        }
      })
      .catch(async (e) => {
        if (!live) return;
        fail(problem(e));
        if (!user || [401, 403].includes(e.response?.status)) return;
        const cache = await AsyncStorage.getItem(key)
          .then((x) => JSON.parse(x))
          .catch(() => null);
        if (live && cache?.point === point) setWeek(cache.data);
      });
    return () => {
      live = false;
    };
  }, [lat, lon, enabled, attempt]);
  if (!enabled) return <Btn light label="Show 7-day forecast" onPress={() => retry(1)} />;
  if (error && !week)
    return (
      <View style={{ gap: 8 }}>
        <Text style={s.body}>Forecast unavailable. {error} You can still save this garden.</Text>
        <Btn label="Retry forecast" light onPress={() => retry((n) => n + 1)} />
      </View>
    );
  if (!week) return <ActivityIndicator accessibilityLabel="Loading forecast" />;
  return (
    <View style={s.hero}>
      {!!error && (
        <>
          <Text style={{ color: 'white' }}>
            Offline copy · {new Date(week.fetched_at).toLocaleString()} · Refresh before planning
          </Text>
          <Btn label="Retry forecast" light onPress={() => retry((n) => n + 1)} />
        </>
      )}
      <Text style={{ color: '#C4EEA7', fontWeight: '700' }}>7-DAY OUTDOOR FORECAST</Text>
      <Text style={[s.title, { color: 'white' }]}>{place}</Text>
      <Text style={{ color: 'white' }}>Daily low / high</Text>
      {week.dates.map((day, i) => (
        <View key={day} style={s.row}>
          <Text style={{ color: 'white', flex: 1 }}>{day}</Text>
          <Text style={{ color: 'white', fontWeight: '700' }}>
            {week.lows[i]}° / {week.highs[i]}°C
          </Text>
        </View>
      ))}
      <Text style={{ color: '#E5F6E4' }}>
        Rain {week.rain} mm this week · Humidity {week.humidity}% at check
      </Text>
      <ForecastInfo dark />
    </View>
  );
}
