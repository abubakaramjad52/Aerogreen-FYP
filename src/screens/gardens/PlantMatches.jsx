import ForecastInfo from '../../components/common/ForecastInfo';
import React, { useCallback, useState, useRef, useEffect } from 'react';
import { Text, View, ActivityIndicator, Linking } from 'react-native';
import { Leaf, ChevronDown, ChevronUp, MapPin, Sprout } from 'lucide-react-native';
import { colors as c } from '../../theme';
import { gardenService as api } from '../../services/gardenService';
import {
  Frame,
  Field,
  Status,
  Tap,
  Btn,
  s,
  useGardenData,
  problem,
  niceArea,
  methods,
  water,
} from './GardenUI';

const labels = { match: 'Match this week', check: 'Check first', wait: 'Wait or adjust' };
const pale = { color: '#E5F6E4', lineHeight: 21 };
const white = { ...s.heading, color: '#fff' };
const celsius = (f) => Number((((f - 32) * 5) / 9).toFixed(1));
function Plant({ item: r, bed }) {
  const [open, toggle] = useState(false);
  const Icon = open ? ChevronUp : ChevronDown;
  const color = { match: c.primary, check: '#835315', wait: '#655F55' }[r.status];
  return (
    <View style={s.card}>
      <Tap accessibilityState={{ expanded: open }} style={s.row} onPress={() => toggle(!open)}>
        <View style={[s.icon, { backgroundColor: c.softGreen }]}>
          <Sprout color={c.primary} />
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={[s.kicker, { color }]}>{labels[r.status].toUpperCase()}</Text>
          <Text style={s.title}>{r.name}</Text>
          <Text style={s.body}>
            {r.days}/7 highs in range · {r.min_sun}h+ sun
          </Text>
        </View>
        <Icon color={c.primary} size={20} />
      </Tap>
      {open && (
        <>
          <Text style={s.label}>
            {r.season === 'cool' ? 'Cool' : 'Warm'} season · {celsius(r.low_f)}–{celsius(r.high_f)}{' '}
            °C
          </Text>
          <Text style={s.body}>
            Bed spacing guide · {Number(r.spacing_cm)} cm{bed ? '' : ' (not pot size)'}
          </Text>
          {r.reasons.length ? (
            r.reasons.map((line) => (
              <Text key={line} style={[s.body, { color }]}>
                • {line}
              </Text>
            ))
          ) : (
            <Text style={s.body}>
              Sunlight and bed width meet the guide. All seven highs are in range.
            </Text>
          )}
          <Text style={s.label}>{r.note}</Text>
          <Text style={s.body}>Rule reviewed {r.reviewed_on}</Text>
        </>
      )}
    </View>
  );
}
function Results({ data, place, row, reset }) {
  const w = data.week,
    [filter, setFilter] = useState('all');
  const picks = data.items.filter((x) => filter === 'all' || filter === x.status);
  const [linkError, error] = useState(false);
  const count = (k) => data.items.filter((x) => x.status === k).length;
  return (
    <>
      <View style={s.hero}>
        <Text style={pale}>
          {row.name} / {place}
        </Text>
        <Text style={white}>
          {count('match')} matched · {count('check')} to check
        </Text>
        <Text style={pale}>
          7-day forecast · {w.dates[0]} to {w.dates[6]}
        </Text>
        <View style={[s.row, { alignItems: 'flex-end' }]}>
          {w.highs.map((h, i) => (
            <View key={i} style={{ flex: 1, alignItems: 'center', gap: 5 }}>
              <Text style={{ color: '#fff', fontSize: 11 }}>{Math.round(h)}°</Text>
              <View
                style={{
                  backgroundColor: '#B2EA99',
                  borderRadius: 8,
                  width: 12,
                  height:
                    12 +
                    ((h - Math.min(...w.highs)) * 28) /
                      Math.max(1, Math.max(...w.highs) - Math.min(...w.highs)),
                }}
              />
              <Text style={{ color: '#fff', fontSize: 11 }}>{w.dates[i].slice(-2)}</Text>
            </View>
          ))}
        </View>
        <Text style={pale}>
          Daily highs °C · Lowest low {Math.min(...w.lows)}°C{'\n'}Rain {w.rain} mm this week ·
          Humidity at check {w.humidity}%
        </Text>
      </View>
      <Btn light label="Change location" onPress={reset} />
      <Text style={s.body}>
        {row.sunlight}h direct sun · {water[row.water]} water · {niceArea(row)} ·{' '}
        {methods[row.method]}
      </Text>
      <Text style={s.title}>Vegetables for this week</Text>
      <Text style={s.body}>
        Tap a plant for details. This compares seven forecast highs with broad growing ranges. Check
        local planting dates, soil temperature and frost risk before sowing. Rain and humidity are
        context only.
      </Text>
      <View style={[s.row, { flexWrap: 'wrap' }]}>
        {Object.entries({ all: 'All', ...labels }).map(([k, v]) => (
          <Tap
            key={k}
            onPress={() => setFilter(k)}
            accessibilityState={{ selected: filter === k }}
            style={{
              padding: 11,
              borderRadius: 20,
              backgroundColor: k === filter ? c.primary : c.softGreen,
            }}
          >
            <Text style={[s.label, k === filter && { color: '#fff' }]}>
              {v} {k === 'all' ? data.items.length : count(k)}
            </Text>
          </Tap>
        ))}
      </View>
      {!picks.length && (
        <Text style={s.body}>No plants in this category. Choose All to review the reasons.</Text>
      )}
      {picks.map((r) => (
        <Plant key={r.code} item={r} bed={row.method === 'bed'} />
      ))}
      <View style={s.card}>
        <Text style={s.label}>How we check</Text>
        <Text style={s.body}>
          Under 5 days in band or a freeze triggers a wait. Partial weeks, low water and unverified
          container sizes need a check. Bed checks use the shorter side. A match does not
          predict yield.
        </Text>
        <Text style={s.body}>
          Updated{' '}
          {new Date(w.fetched_at).toLocaleString()} (device time).
        </Text>
        <ForecastInfo/>
        {[
          [
            'Temperature & spacing ↗',
            'https://extension.colostate.edu/resource/vegetable-planting-guide/',
          ],
          [
            'Sunlight guide ↗',
            'https://extension.umd.edu/sites/extension.umd.edu/files/2021-04/Gardening%20101.pdf',
          ],
        ].map(([label, url]) => (
          <Btn
            key={url}
            light
            label={label}
            onPress={() => Linking.openURL(url).catch(() => error(true))}
          />
        ))}
        {linkError && <Text style={s.body}>Could not open the source in your browser.</Text>}
      </View>
    </>
  );
}
function Picker({ row, navigation, reload, scroll }) {
  const [q, update] = useState(row.location.slice(0, 80)),
    [cities, list] = useState(null),
    [busy, lock] = useState(false),
    [error, fail] = useState(''),
    [report, show] = useState(null);
  useEffect(() => {
    if (report) scroll.current?.scrollTo({ y: 0, animated: false });
  }, [report, scroll]);
  const pending = useRef(false),
    alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  async function run(task, accept) {
    if (pending.current) return;
    pending.current = true;
    lock(true);
    fail('');
    try {
      const value = await task();
      if (alive.current) accept(value);
    } catch (e) {
      if (alive.current) fail(problem(e));
    } finally {
      pending.current = false;
      if (alive.current) lock(false);
    }
  }
  function choose(city) {
    const coords = city ? { lat: city.lat, lon: city.lon } : null;
    run(
      async () => {
        const [data,near] = await Promise.all([
          api.matches(row.id,row.version,coords),
          city ? null : api.nearby(Number(row.latitude),Number(row.longitude)).catch(()=>null)
        ]);
        return {data,place:city ? city.label+' (city estimate)' : near?.city ? 'Near '+near.city+', '+near.country : 'Garden GPS'};
      }, show,
    );
  }
  if (row.space_type === 'indoor')
    return (
      <View style={s.card}>
        <Text style={s.title}>Indoor conditions needed</Text>
        <Text style={s.body}>
          Outdoor forecasts do not describe room temperatures or grow lights. Choose an outdoor
          garden for this check.
        </Text>
      </View>
    );
  if (report) return <Results {...report} row={row} reset={() => show(null)} />;
  return (
    <>
      <View style={s.hero}>
        <Leaf color="#D6F6AF" size={32} />
        <Text style={white}>{row.name}</Text>
        <Text style={pale}>
          {row.location} · {niceArea(row)} · {row.sunlight}h sun
        </Text>
        <Text style={pale}>
          Check eight vegetables against your garden and the next seven days of local weather.
        </Text>
      </View>
      <View style={s.card}>
        <View style={s.row}>
          <MapPin color={c.primary} />
          <Text style={s.title}>Confirm the location</Text>
        </View>
        <Text style={s.body}>
          City search shares the name. Checking the forecast shares rounded
          coordinates. City estimates do not change your saved garden.
        </Text>
        {row.latitude != null && (
          <Btn
            disabled={busy}
            label={'Use garden GPS · ' + row.latitude + ', ' + row.longitude}
            onPress={() => choose(null)}
          />
        )}
        <Field
          label="Town or city"
          value={q}
          editable={!busy}
          maxLength={80}
          onChangeText={(v) => {
            update(v);
            list(null);
            fail('');
          }}
          placeholder="Enter a city name"
        />
        <Btn
          label="Find city"
          light={row.latitude != null}
          disabled={busy || q.trim().length < 2}
          onPress={() => run(() => api.cities(row.id, q.trim()), list)}
        />
        {busy && <ActivityIndicator color={c.primary} />}
        {!!error && (
          <>
            <Text style={s.body}>{error}</Text>
            <Btn label="Reload garden" light onPress={reload} />
          </>
        )}
        {cities?.length === 0 && (
          <Text style={s.body}>No cities found. Try a nearby town or save GPS in Edit garden.</Text>
        )}
        {cities?.map((city, i) => (
          <Btn
            light
            key={i}
            disabled={busy}
            label={city.label + ' · ' + city.lat.toFixed(3) + ', ' + city.lon.toFixed(3)}
            onPress={() => choose(city)}
          />
        ))}
      </View>
      <Btn
        light
        disabled={busy}
        label="Edit garden"
        onPress={() => navigation.navigate('GardenForm', { id: row.id })}
      />
    </>
  );
}
export default function PlantMatches({ route, navigation }) {
  const scroll = useRef(null);
  const { id } = route.params;
  const feed = useGardenData(useCallback(() => api.get(id), [id]));
  return (
    <Frame scrollRef={scroll} title="Plant matches" onBack={() => navigation.goBack()}>
      <Status feed={feed} />
      {feed.data && <Picker scroll={scroll} row={feed.data} navigation={navigation} reload={feed.reload} />}
    </Frame>
  );
}
