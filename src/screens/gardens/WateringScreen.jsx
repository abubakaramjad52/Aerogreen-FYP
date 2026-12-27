import React, { useState, useCallback, useRef, useEffect } from 'react';
import { Text, View, ActivityIndicator, Keyboard, Linking } from 'react-native';
import { Droplets, CloudRain, Sun, ChevronDown, ChevronUp, MapPin } from 'lucide-react-native';
import { colors as c } from '../../theme';
import ForecastInfo from '../../components/common/ForecastInfo';
import { gardenService as api } from '../../services/gardenService';
import { feedback } from '../../utils/feedback';
import {
  Frame,
  Tap,
  Status,
  Field,
  Choice,
  Btn,
  s,
  useGardenData,
  problem,
  methods,
} from './GardenUI';

const stages = {
  initial: 'New planting',
  mid: 'Full canopy',
  end: 'End of season',
  unsure: 'Growing / unsure',
};
const soils = { dry: 'Dry', moist: 'Moist', wet: 'Wet' };
const white = { color: 'white', lineHeight: 21 };
function advice(today, soil, watered, bed) {
  if (today.low != null && today.low <= 0)
    return 'Frost risk. Wait until the soil thaws and check again.';
  if (soil === 'wet') return 'Skip watering. Check drainage before adding more water.';
  if (soil === 'moist') return 'Hold off for now. Check again when the soil starts to dry.';
  if (watered) return 'If watered, allow water to soak in and recheck before adding more.';
  if (!soil)
    return 'Check the soil near the roots before deciding. Surface colour alone can mislead.';
  const base = bed
    ? 'Water slowly at the base. Stop if water begins to pool.'
    : 'Water dry containers slowly. Check drainage and empty standing water.';
  return base + (today.precip > 0 ? ' Rain is possible. Recheck after it falls.' : '');
}

function Location({ g, pick }) {
  const [q, type] = useState(g.location.slice(0, 80)),
    [rows, set] = useState(null),
    [busy, lock] = useState(false),
    [error, fail] = useState('');
  async function search() {
    Keyboard.dismiss();
    lock(true);
    fail('');
    set(null);
    try {
      set(await api.cities(g.id, q.trim()));
    } catch (e) {
      fail(problem(e));
    } finally {
      lock(false);
    }
  }
  return (
    <View style={s.card}>
      <View style={s.row}>
        <MapPin size={19} color={c.primary} />
        <Text style={s.title}>Where is the garden?</Text>
      </View>
      <Text style={s.body}>
        Use saved GPS only if it belongs to this garden. Open-Meteo receives coordinates rounded to
        3 decimals for forecasts. City search shares the name.
      </Text>
      {g.latitude != null && (
        <Btn
          label={'Garden GPS · ' + g.latitude + ', ' + g.longitude}
          disabled={busy}
          onPress={() => pick({ label: 'Garden GPS', city: null })}
        />
      )}
      <Field
        label="Town or city"
        value={q}
        maxLength={80}
        editable={!busy}
        onChangeText={(v) => {
          type(v);
          set(null);
          fail('');
        }}
      />
      <Btn
        label={busy ? 'Finding…' : 'Find city'}
        light={g.latitude != null}
        disabled={busy || q.trim().length < 2}
        onPress={search}
      />
      {!!error && <Text style={s.body}>{error}</Text>}
      {rows?.length === 0 && <Text style={s.body}>No city found. Try a nearby town.</Text>}
      {rows?.map(({ lat, lon, label }, i) => (
        <Btn
          key={i}
          light
          label={label + ' · ' + lat.toFixed(2) + ', ' + lon.toFixed(2)}
          onPress={() => pick({ label: label + ' (approx.)', city: { lat, lon } })}
        />
      ))}
    </View>
  );
}

function Week({ g, zone, stage, place, revision, back, reload }) {
  const [older, toggleHistory] = useState(false);
  const inside = g.space_type === 'indoor';
  const body = {
    offset: -new Date().getTimezoneOffset(),
    crop: zone.code,
    layout: revision,
    city: place.city,
    stage,
  };
  const [data, set] = useState(null),
    [error, fail] = useState(''),
    [soil, check] = useState(''),
    [water, mark] = useState(''),
    [open, expand] = useState(false),
    [saving, lock] = useState(false);
  const guard = useRef(false),
    alive = useRef(true);
  const refresh = useCallback(async () => {
    fail('');
    set(null);
    check('');
    mark('');
    try {
      const next = await api.water(g.id, {
        offset: -new Date().getTimezoneOffset(),
        crop: zone.code,
        layout: revision,
        city: place.city,
        stage,
      });
      if (alive.current) set(next);
    } catch (e) {
      if (alive.current) fail(problem(e));
    }
  }, [g.id, zone.code, revision, place.city, stage]);
  useEffect(() => {
    alive.current = true;
    refresh();
    return () => {
      alive.current = false;
    };
  }, [refresh]);
  if (error)
    return (
      <View style={s.card}>
        <Text style={s.title}>Could not build the schedule</Text>
        <Text style={s.body}>{error}</Text>
        <Btn label="Retry" onPress={refresh} />
        <Btn light label="Reload garden" onPress={reload} />
        <Btn light label="Change settings" onPress={back} />
      </View>
    );
  if (!data) return <ActivityIndicator color={c.primary} />;
  const today = data.days[0],
    last = data.history.find((r) => r.current_layout !== false && r.local_day === today.date);
  const bed = g.method === 'bed';
  async function save() {
    if (guard.current) return;
    guard.current = true;
    lock(true);
    try {
      await api.water(
        g.id,
        {
          ...body,
          day: today.date,
          previous: last?.revision || null,
          moisture: soil,
          watered: water === 'yes',
        },
        true,
      );
      if (alive.current) {
        feedback.success('Check saved', zone.name);
        await refresh();
      }
    } catch (e) {
      if (alive.current)
        feedback.error('Check not confirmed', problem(e) + ' Refresh before trying again.');
    } finally {
      guard.current = false;
      if (alive.current) lock(false);
    }
  }
  return (
    <>
      <View style={s.hero}>
        <View style={s.row}>
          <Droplets color="#CDF2AB" size={24} />
          <Text style={white}>TODAY · {today.date}</Text>
        </View>
        <Text style={[s.heading, { color: 'white' }]}>
          {zone.name} · {g.name}
        </Text>
        <Text style={white}>
          {place.label} · {stages[stage]}
        </Text>
        <Text style={white}>
          {inside
            ? 'Use actual room conditions'
            : today.low + '°–' + today.high + '°C · ' + today.precip + ' mm precipitation'}
        </Text>
        <Text style={[s.title, { color: '#D5F9BC' }]}>{today.note}</Text>
        {!!data.alerts?.[today.date] && <Text style={white}>{data.alerts[today.date]}</Text>}
        {last && (
          <Text style={white}>
            Saved · {soils[last.moisture]} soil · {last.watered ? 'Watered' : 'Not watered'}
          </Text>
        )}
      </View>
      <View style={s.row}>
        <Btn style={{ flex: 1 }} disabled={saving} light label="Change" onPress={back} />
        <Btn style={{ flex: 1 }} disabled={saving} light label="Refresh" onPress={refresh} />
      </View>
      <View style={s.card} pointerEvents={saving ? 'none' : 'auto'}>
        <Choice label="How does the soil feel now?" values={soils} value={soil} onChange={check} />
        <Text style={s.body}>
          {advice(today, soil, water ? water === 'yes' : last?.watered, bed)}
        </Text>
        {!!soil && (
          <>
            <Choice
              label="Watered at any time today?"
              values={{ yes: 'Yes', no: 'No' }}
              value={water}
              onChange={mark}
            />
            <Btn
              label={saving ? 'Saving…' : last ? 'Update today’s check' : 'Save today’s check'}
              disabled={!water || saving}
              onPress={save}
            />
          </>
        )}
      </View>
      {['pots', 'bags'].includes(g.method) &&
        soil === 'dry' &&
        water !== 'yes' &&
        !last?.watered && <Measure count={zone.count} />}
      <View style={s.card}>
        <Text style={s.title}>7-day watering checks</Text>
        <Text style={s.body}>
          {inside
            ? 'Follow the daily checklist. Adjust for room heat, light and soil drainage.'
            : !bed
              ? 'For containers and mixed spaces, check each root zone daily. Potting mix and drainage affect water needs.'
              : !data.kc
                ? 'Select a known growth stage to see bed water use.'
                : 'Estimated crop use for ' +
                  data.area +
                  ' m² before rain. This is not a dose to pour. Check moisture first.'}
        </Text>
        {data.days.map((d) => (
          <View
            key={d.date}
            style={{ borderTopWidth: 1, borderTopColor: c.border, paddingTop: 12, gap: 5 }}
          >
            {inside ? (
              <Text style={s.label}>{d.date}</Text>
            ) : (
              <View style={s.row}>
                {d.precip > 0 ? (
                  <CloudRain size={18} color={c.secondary} />
                ) : (
                  <Sun size={18} color={c.secondary} />
                )}
                <Text style={[s.label, { flex: 1 }]}>
                  {d.date.slice(5).replace('-', '/')} · {d.high}°C
                </Text>
                <Text style={s.body}>{d.precip} mm</Text>
              </View>
            )}
            {d !== today && !!data.alerts?.[d.date] && (
              <Text style={s.label}>{data.alerts[d.date]}</Text>
            )}
            <Text style={s.body}>{d.note}</Text>
            {d.litres != null && <Text style={s.label}>Est. use · {d.litres} L</Text>}
          </View>
        ))}
        {!inside && (
          <Text style={s.body}>
            Dates are month/day. Millimetres show forecast precipitation. Check what reaches the
            soil before adjusting water.
          </Text>
        )}
      </View>
      {!!data.history.length && (
        <View style={s.card}>
          <Text style={s.title}>Recent checks</Text>
          {data.history.slice(0, older ? 30 : 4).map((r) => (
            <Text style={s.body} key={r.local_day}>
              {r.local_day}
              {r.current_layout === false ? ' · Prior layout' : ''} · {soils[r.moisture]} ·{' '}
              {r.watered ? 'Watered' : 'Not watered'}
            </Text>
          ))}
          {data.history.length > 4 && (
            <Btn
              light
              label={older ? 'Show less' : 'Show recent 30 checks'}
              onPress={() => toggleHistory(!older)}
            />
          )}
        </View>
      )}
      {!inside && (
        <Tap
          style={[s.row, s.card, { flexDirection: 'row', justifyContent: 'space-between' }]}
          onPress={() => expand(!open)}
          accessibilityState={{ expanded: open }}
        >
          <Text style={s.label}>How this works</Text>
          {open ? <ChevronUp color={c.primary} /> : <ChevronDown color={c.primary} />}
        </Tap>
      )}
      {open && (
        <View style={s.card}>
          <Text style={s.body}>
            Updated {new Date(data.fetched_at).toLocaleString()} (device time). The week assumes the
            selected growth stage stays the same. Forecasts can change.
          </Text>
          <Text style={s.body}>
            For soil beds, reference evaporation × crop factor × planted spacing area estimates
            daily water use. {data.kc ? 'Crop factor ' + data.kc + '. ' : ''}Stored soil water,
            irrigation losses, shade and actual rainfall are not measured. Frost days have no volume
            estimate.
          </Text>
          <Text style={s.body}>
            Extra checks are suggested for containers, new plantings, highs of 30°C or more or
            estimated demand of at least 5 mm. These are planning rules. A forecast alone never
            confirms wet soil.
          </Text>
          <Btn
            light
            label="FAO crop factors ↗"
            onPress={() =>
              Linking.openURL('https://www.fao.org/4/x0490e/x0490e0b.htm').catch(() =>
                feedback.warning('Link unavailable', 'See the guide in your installation folder.'),
              )
            }
          />
          <ForecastInfo />
        </View>
      )}
    </>
  );
}
function Setup({ data, navigation, reload, scroll }) {
  const g = data.garden;
  const [crop, select] = useState(''),
    [stage, setStage] = useState(''),
    [place, pick] = useState(null);
  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, [place, scroll]);
  if (!data.saved || data.stale)
    return (
      <View style={s.card}>
        <Text style={s.title}>
          {data.stale ? 'Review your layout' : 'Choose your plants first'}
        </Text>
        <Text style={s.body}>
          Save a current layout so the schedule can use planted space without paths or gaps.
        </Text>
        <Btn
          label="Garden layout"
          onPress={() => navigation.navigate('LayoutPlanner', { id: g.id })}
        />
      </View>
    );
  const zones = data.saved.result.zones;
  const zone = zones.find((z) => z.code === crop);
  if (place)
    return (
      <Week
        g={g}
        zone={zone}
        stage={stage}
        place={place}
        revision={data.saved.revision}
        back={() => pick(null)}
        reload={reload}
      />
    );
  return (
    <>
      <View style={s.hero}>
        <Droplets color="#C9EEB5" />
        <Text style={[s.heading, { color: 'white' }]}>{g.name}</Text>
        <Text style={white}>
          {methods[g.method]} · {g.location}
        </Text>
        <Text style={white}>Plan the next seven days. Check one planted crop at a time.</Text>
      </View>
      <View style={s.card}>
        <Choice
          label="What is growing?"
          values={Object.fromEntries(zones.map((z) => [z.code, z.name]))}
          value={crop}
          onChange={(v) => {
            select(v);
            const entry = data.journal?.[v];
            setStage(
              entry
                ? { sprout: 'initial', flower: 'mid', fruit: 'mid' }[entry.stage] || 'unsure'
                : '',
            );
          }}
        />
        {!!crop && (
          <>
            {data.journal?.[crop] && (
              <Text style={s.body}>
                Journal · {data.journal[crop].stage} on {data.journal[crop].observed}. Confirm the
                suggested stage before continuing.
              </Text>
            )}
            <Choice label="Growth stage" value={stage} values={stages} onChange={setStage} />
            <Text style={s.body}>
              Choose Growing / unsure between stages. Full canopy means the crop has reached its
              usual peak cover.
            </Text>
            {['pepper', 'squash', 'cucumber'].includes(crop) && (
              <Text style={s.body}>
                Guide assumes{' '}
                {
                  { pepper: 'bell pepper', squash: 'zucchini', cucumber: 'fresh market cucumber' }[
                    crop
                  ]
                }
                .
              </Text>
            )}
          </>
        )}
      </View>
      {!!stage &&
        (g.space_type === 'indoor' ? (
          <Btn
            label="View indoor checks"
            onPress={() => pick({ label: 'Indoor · device dates', city: null })}
          />
        ) : (
          <Location g={g} pick={pick} />
        ))}
    </>
  );
}
export default function WateringScreen({ route, navigation }) {
  const { id } = route.params;
  const scroll = useRef(null);
  const feed = useGardenData(useCallback(() => api.layout(id), [id]));
  return (
    <Frame scrollRef={scroll} title="Watering" onBack={() => navigation.goBack()}>
      <Status feed={feed} />
      {feed.data && (
        <Setup scroll={scroll} data={feed.data} navigation={navigation} reload={feed.reload} />
      )}
      {feed.data && <Archive id={id} />}
    </Frame>
  );
}

function Measure({ count }) {
  const [dose, set] = useState(''),
    [pots, number] = useState(String(count));
  const valid = /^\d{1,6}$/.test(dose) && /^\d{1,6}$/.test(pots) && +pots > 0 && +dose > 0;
  return (
    <View style={s.card}>
      <Text style={s.title}>Container calculator</Text>
      <Text style={s.body}>
        Only group similar dry pots. Measure what one needs, then adjust each pot individually.
      </Text>
      <View style={s.row}>
        <Field
          label="Measured ml / pot"
          keyboardType="number-pad"
          value={dose}
          onChangeText={set}
          maxLength={6}
        />
        <Field
          label="Dry pots"
          keyboardType="number-pad"
          value={pots}
          onChangeText={number}
          maxLength={6}
        />
      </View>
      {valid && <Text style={s.label}>Total · {(Number(dose) * Number(pots)) / 1000} L</Text>}
    </View>
  );
}

function Archive({ id }) {
  const [page, go] = useState(null);
  return (
    <View style={s.card}>
      <Tap
        style={s.row}
        accessibilityState={{ expanded: page !== null }}
        onPress={() => go(page === null ? 0 : null)}
      >
        <Droplets size={18} color={c.primary} />
        <Text style={[s.label, { flex: 1 }]}>Watering history</Text>
        {page === null ? <ChevronDown color={c.primary} /> : <ChevronUp color={c.primary} />}
      </Tap>
      {page !== null && <HistoryPage page={page} go={go} id={id} />}
    </View>
  );
}
function HistoryPage({ page, go, id }) {
  const feed = useGardenData(useCallback(() => api.history(id, page * 15), [id, page]));
  return (
    <>
      <Status feed={feed} />
      {feed.data?.items.length === 0 && <Text style={s.body}>No saved checks here yet.</Text>}
      {feed.data?.items.map((r) => (
        <View key={r.revision}>
          <Text style={s.label}>
            {r.plant} · {r.local_day}
          </Text>
          <Text style={s.body}>
            {soils[r.moisture]} · {r.watered ? 'Watered' : 'Not watered'}
            {r.current_layout ? '' : ' · Prior layout'}
          </Text>
        </View>
      ))}
      <View style={s.row}>
        {page > 0 && <Btn light label="Newer" onPress={() => go(page - 1)} />}
        {feed.data?.more && <Btn light label="Older" onPress={() => go(page + 1)} />}
      </View>
    </>
  );
}
