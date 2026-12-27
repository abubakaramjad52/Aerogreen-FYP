import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, Image, Keyboard, Linking, ActivityIndicator } from 'react-native';
import { usePreventRemove } from '@react-navigation/native';
import { launchImageLibrary } from 'react-native-image-picker';
import {
  Sprout,
  Bell,
  ChevronRight,
  CalendarDays,
  Camera,
  Plus,
  Leaf,
  Ruler,
} from 'lucide-react-native';
import {
  growth as api,
  syncReminders,
  testNotice,
  reminderHour,
  setHour,
  supported,
} from '../../services/growthService';
import { useAuth } from '../../hooks/useAuth';
import { feedback } from '../../utils/feedback';
import { colors as c } from '../../theme';
import { Frame, Status, Tap, Btn, Field, Choice, s, useGardenData, problem } from './GardenUI';

// CSU Vegetable Planting Guide, table 1. T values start at transplant.
const typical = {
  seed: {
    lettuce: 60,
    spinach: 40,
    bean: 60,
    cucumber: 55,
    squash: 50,
    carrot: 70,
    radish: 30,
    turnip: 50,
    beet: 60,
  },
  transplant: { tomato: 65, eggplant: 60, pepper: 70 },
};
const stages = {
  sprout: 'Sprout',
  leaf: 'Leaves',
  flower: 'Flowering',
  fruit: 'Fruiting',
  picking: 'Picking',
  other: 'Other',
};
const hours = { '-1': 'Off', 7: '7 am', 9: '9 am', 17: '5 pm', 19: '7 pm' };
const white = { color: '#ECF8E4', lineHeight: 21 };
const pad = (v) => String(v).padStart(2, '0');
function today() {
  const d = new Date();
  return [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join('-');
}
const num = (d) => Date.parse(d + 'T00:00:00Z') / 86400000;
const days = (x, y) => num(y) - num(x);
const good = (d) =>
  /^\d{4}-\d\d-\d\d$/.test(d) &&
  Number.isFinite(num(d)) &&
  new Date(num(d) * 86400000).toISOString().slice(0, 10) === d &&
  d <= today() &&
  d >= '1900-01-01';
function title(p, crops) {
  return (crops[p.crop] || p.crop) + (p.variety ? ' · ' + p.variety : '');
}
function harvest(p) {
  if (p.finished) return 'Finished · ' + p.finished;
  if (!p.earliest) return 'No harvest estimate';
  const d = today();
  if (d > p.latest) return 'Past estimate · check ripeness';
  if (d >= p.earliest) return 'Harvest window · check ripeness';
  return 'First harvest check in ' + days(d, p.earliest) + ' days';
}
function confirm(label, note, action) {
  feedback.confirm(label, note, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Confirm', onPress: action },
  ]);
}
function Notice() {
  const { user } = useAuth();
  const [hour, select] = useState(null),
    [saved, save] = useState(null),
    [busy, lock] = useState(false),
    [error, fail] = useState('');
  const pending = useRef(false);
  useEffect(() => {
    reminderHour(user.id)
      .then((h) => {
        select(String(h));
        save(String(h));
      })
      .catch(() => fail('Unable to read settings.'));
  }, [user.id]);
  async function run(test) {
    if (pending.current) return;
    pending.current = true;
    lock(true);
    fail('');
    try {
      if (test) {
        await testNotice();
        feedback.success('Test sent', 'Check the Android notification panel.');
      } else {
        const n = await setHour(user.id, Number(hour));
        save(hour);
        feedback.success(
          hour === '-1' ? 'Reminders off' : 'Reminder saved',
          hour === '-1'
            ? 'No more checks on this device.'
            : n
              ? 'Next check around ' + hours[hour] + ' local time.'
              : 'Add an active planting to start receiving reminders.',
        );
      }
    } catch (e) {
      fail(e.message || 'Could not sync. Try again.');
    } finally {
      pending.current = false;
      lock(false);
    }
  }
  return (
    <>
      <View style={s.hero}>
        <Bell color="#D7F7B8" />
        <Text style={[s.heading, { color: 'white' }]}>One daily garden check</Text>
        <Text style={white}>
          For all active plantings on this phone. A reminder means check the soil, not automatically
          water it.
        </Text>
      </View>
      <View style={s.card}>
        {supported ? (
          <>
            <Choice
              label="Device local time"
              values={hours}
              value={hour}
              onChange={(v) => {
                if (!busy) select(v);
              }}
            />
            <Text style={s.body}>
              Last saved · {hours[saved] || '…'}. Android may delay delivery. Allow notifications
              when prompted.
            </Text>
            <Btn
              label={busy ? 'Please wait…' : 'Save reminders'}
              disabled={busy || hour == null}
              onPress={() => run(false)}
            />
            <Btn light label="Send test notification" disabled={busy} onPress={() => run(true)} />
            {!!error && (
              <>
                <Text style={s.body}>{error}</Text>
                <Btn
                  light
                  label="Android app settings"
                  onPress={() =>
                    Linking.openSettings().catch(() => fail('Open Settings → Apps → AeroGreen.'))
                  }
                />
              </>
            )}
          </>
        ) : (
          <Text style={s.body}>
            Local reminders need the updated Android build. Your journal still works.
          </Text>
        )}
      </View>
      <View style={s.card}>
        <Text style={s.title}>When will I be reminded?</Text>
        <Text style={s.body}>
          Daily · Soil check unless already watered. Refresh watering for weather alerts.{'\n'}After
          7 days without an entry · Update growth.{'\n'}
          During the estimated harvest window · Check ripeness.
        </Text>
        <Text style={s.body}>
          The last two prompts join the daily check while due. Open AeroGreen to refresh changes
          from another device. Logging out pauses reminders.
        </Text>
      </View>
    </>
  );
}

function Photo({ id, pid, eid }) {
  const [src, set] = useState(''),
    [busy, lock] = useState(false);
  async function open() {
    if (src) {
      set('');
      return;
    }
    lock(true);
    try {
      set(await api.photo(id, pid, eid));
    } catch (e) {
      feedback.error('Photo unavailable', problem(e));
    } finally {
      lock(false);
    }
  }
  return (
    <>
      <Btn
        light
        disabled={busy}
        label={busy ? 'Opening…' : src ? 'Hide photo' : 'View photo'}
        onPress={open}
      />
      {!!src && (
        <Image
          accessibilityLabel="Plant observation"
          resizeMode="contain"
          source={{ uri: 'data:image/jpeg;base64,' + src }}
          style={{ height: 250, width: '100%', borderRadius: 16 }}
        />
      )}
    </>
  );
}

function Journal({ id, nav }) {
  const feed = useGardenData(useCallback(() => api.list(id), [id]));
  const d = feed.data;
  const [past, show] = useState('active');
  if (!d) return <Status feed={feed} />;
  const list = d.items.filter((p) => !!p.finished === (past === 'past'));
  const push = (mode, params = {}) => nav.push('Growth', { mode, id, ...params });
  return (
    <>
      <View style={s.hero}>
        <Sprout color="#D9F7C2" />
        <Text style={[s.heading, { color: 'white' }]}>{d.name}</Text>
        <Text style={white}>
          {d.items.filter((p) => !p.finished).length} active ·{' '}
          {d.items.filter((p) => p.finished).length} finished
        </Text>
        <Btn
          light
          label="+  Track a plant"
          onPress={() => push('plant', { crops: d.crops, layout: d.in_layout })}
        />
      </View>
      <Tap style={[s.card, s.row]} onPress={() => push('notice')}>
        <Bell color={c.primary} size={20} />
        <View style={{ flex: 1 }}>
          <Text style={s.title}>Automatic reminders</Text>
          <Text style={s.body}>Soil, growth & harvest checks</Text>
        </View>
        <ChevronRight color={c.primary} />
      </Tap>
      <Choice
        label="Plantings"
        value={past}
        values={{ active: 'Growing', past: 'Finished' }}
        onChange={show}
      />
      {!list.length && (
        <View style={s.card}>
          <Text style={s.body}>
            {past === 'past'
              ? 'Completed plantings will appear here.'
              : 'Track a crop you have planted. Add a photo or measurement as it grows.'}
          </Text>
        </View>
      )}
      {list.map((p) => {
        const due = days(p.observed || p.start_day, today()) >= 7;
        return (
          <Tap
            key={p.id}
            style={s.card}
            onPress={() => push('detail', { pid: p.id, name: title(p, d.crops) })}
          >
            <View style={s.row}>
              <Leaf size={19} color={c.secondary} />
              <Text style={[s.title, { flex: 1 }]}>{title(p, d.crops)}</Text>
              <ChevronRight color={c.secondary} />
            </View>
            <Text style={s.body}>
              {p.start_day} · {stages[p.stage] || 'Started'}
              {p.height != null ? ' · ' + p.height + ' cm' : ''}
            </Text>
            <Text style={s.label}>{harvest(p)}</Text>
            {due && !p.finished && <Text style={s.kicker}>GROWTH UPDATE DUE</Text>}
          </Tap>
        );
      })}
      <Btn light label="Watering schedule" onPress={() => nav.navigate('Watering', { id })} />
    </>
  );
}

function Edit({ params, nav }) {
  const { mode, id, pid, plant: p, entry: e, crops, layout } = params;
  const isPlant = mode === 'plant';
  const [form, write] = useState(() =>
    isPlant
      ? {
          crop: p?.crop || '',
          variety: p?.variety || '',
          start_day: p?.start_day || today(),
          start_kind: p?.start_kind || 'seed',
          min_days: String(p?.min_days ?? ''),
          max_days: String(p?.max_days ?? ''),
        }
      : {
          observed: e?.observed || today(),
          stage: e?.stage || '',
          height: String(e?.height ?? ''),
          note: e?.note || '',
          photo: null,
          clear: false,
        },
  );
  const [dirty, changed] = useState(false),
    [busy, lock] = useState(false),
    [exit, leave] = useState(null);
  const pending = useRef(false);
  usePreventRemove(!exit && (dirty || busy), ({ data }) => {
    if (!pending.current)
      confirm('Discard changes?', 'This entry has not been saved.', () => leave(data.action));
  });
  useEffect(() => {
    if (exit) exit === true ? nav.goBack() : nav.dispatch(exit);
  }, [exit, nav]);
  function patch(o) {
    changed(true);
    write((x) => {
      const next = { ...x, ...o };
      if (isPlant && ('crop' in o || 'start_kind' in o)) {
        const n = String(typical[next.start_kind]?.[next.crop] || '');
        next.min_days = n;
        next.max_days = n;
      }
      return next;
    });
  }
  function field(k, label, props = {}) {
    return (
      <Field label={label} value={form[k]} onChangeText={(v) => patch({ [k]: v })} {...props} />
    );
  }
  function choice(k, label, values) {
    return (
      <Choice label={label} values={values} value={form[k]} onChange={(v) => patch({ [k]: v })} />
    );
  }
  async function pick() {
    try {
      const result = await launchImageLibrary({
        mediaType: 'photo',
        selectionLimit: 1,
        maxWidth: 1200,
        maxHeight: 1200,
        quality: 0.75,
        includeBase64: true,
      });
      if (result.didCancel) return;
      const img = result.assets?.[0]?.base64;
      if (!img || img.length > 2650000) throw Error();
      patch({ photo: img, clear: false });
    } catch {
      feedback.warning('Photo unavailable', 'Choose a JPEG, PNG or WebP photo below 2 MB.');
    }
  }
  async function submit() {
    if (pending.current) return;
    const warn = (msg) => feedback.warning('Check your entry', msg);
    const day = isPlant ? form.start_day : form.observed;
    if (!good(day)) return warn('Use a real date in YYYY-MM-DD format, up to today.');
    if (isPlant) {
      if (!form.crop) return warn('Choose a crop.');
      if (form.min_days || form.max_days) {
        if (
          ![form.min_days, form.max_days].every(
            (v) => /^\d{1,4}$/.test(v) && +v > 0 && +v <= 1095,
          ) ||
          +form.min_days > +form.max_days
        )
          return warn('Use two maturity values from 1 to 1095 days in ascending order.');
      }
    } else {
      if (day < p.start_day || !form.stage)
        return warn('Choose a stage and a date on or after planting.');
      if (form.height && (!/^\d+(\.\d{1,2})?$/.test(form.height) || +form.height > 10000))
        return warn('Enter height in cm with at most two decimals.');
    }
    pending.current = true;
    lock(true);
    Keyboard.dismiss();
    try {
      if (isPlant)
        await api.plant(id, pid, {
          ...form,
          version: p?.version || 0,
          min_days: form.min_days ? +form.min_days : null,
          max_days: form.max_days ? +form.max_days : null,
        });
      else
        await api.entry(id, pid, e?.id, {
          ...form,
          version: p.version,
          height: form.height ? +form.height : null,
        });
      feedback.success(isPlant ? 'Planting saved' : 'Growth recorded');
      syncReminders().catch(() =>
        feedback.warning('Reminder sync pending', 'Reopen AeroGreen when connected.'),
      );
      leave(true);
    } catch (err) {
      feedback.error('Save not confirmed', problem(err));
    } finally {
      pending.current = false;
      lock(false);
    }
  }
  return (
    <>
      <View style={s.card} pointerEvents={busy ? 'none' : 'auto'}>
        {isPlant ? (
          <>
            {p ? (
              <Text style={s.title}>{params.name}</Text>
            ) : (
              choice(
                'crop',
                'Which crop?',
                Object.fromEntries(
                  [...new Set([...layout, ...Object.keys(crops)])]
                    .filter((k) => crops[k])
                    .map((k) => [k, crops[k]]),
                ),
              )
            )}
            {field('variety', 'Variety or label (optional)', {
              maxLength: 80,
              placeholder: 'e.g. Patio cherry',
            })}
            {choice('start_kind', 'Started from', { seed: 'Seed', transplant: 'Transplant' })}
            {field('start_day', 'Planting date · YYYY-MM-DD', { maxLength: 10 })}
            <Text style={s.title}>Harvest estimate</Text>
            <Text style={s.body}>
              {typical[form.start_kind]?.[form.crop]
                ? 'Typical first check · ' + typical[form.start_kind][form.crop] + ' days. '
                : ''}
              Timing varies. Use your seed packet for this starting method or clear both fields. For
              a single number, enter it twice.
            </Text>
            <View style={s.row}>
              {field('min_days', 'From (days)', { keyboardType: 'number-pad', maxLength: 4 })}
              {field('max_days', 'To (days)', { keyboardType: 'number-pad', maxLength: 4 })}
            </View>
          </>
        ) : (
          <>
            <Text style={s.title}>{params.name}</Text>
            {field('observed', 'Observation date · YYYY-MM-DD', { maxLength: 10 })}
            {choice('stage', 'Growth stage', stages)}
            {field('height', 'Height in cm (optional)', {
              keyboardType: 'decimal-pad',
              maxLength: 8,
            })}
            {field('note', 'Notes (optional)', {
              multiline: true,
              maxLength: 600,
              placeholder: 'New leaves, flowers or changes',
            })}
            {form.photo ? (
              <Image
                style={{ height: 190, borderRadius: 14 }}
                resizeMode="contain"
                source={{ uri: 'data:image/jpeg;base64,' + form.photo }}
              />
            ) : e?.has_photo && !form.clear ? (
              <Photo id={id} pid={pid} eid={e.id} />
            ) : null}
            <Tap
              style={[s.row, { backgroundColor: c.softGreen, borderRadius: 14, padding: 14 }]}
              onPress={pick}
            >
              <Camera size={19} color={c.primary} />
              <Text style={s.label}>
                {form.photo || e?.has_photo ? 'Choose another photo' : 'Add a photo'}
              </Text>
            </Tap>
            {(form.photo || (e?.has_photo && !form.clear)) && (
              <Btn light label="Remove photo" onPress={() => patch({ photo: null, clear: true })} />
            )}
          </>
        )}
      </View>
      <Btn
        label={busy ? 'Saving…' : isPlant ? 'Save planting' : 'Save entry'}
        disabled={busy}
        onPress={submit}
      />
    </>
  );
}

function Detail({ params, nav }) {
  const { id, pid } = params;
  const [skip, move] = useState(0);
  const feed = useGardenData(useCallback(() => api.get(id, pid, skip), [id, pid, skip]));
  const [busy, lock] = useState(false),
    guard = useRef(false);
  if (!feed.data) return <Status feed={feed} />;
  const { plant: p, entries, more } = feed.data;
  const name = params.name.split(' · ')[0] + (p.variety ? ' · ' + p.variety : '');
  const edit = (mode, entry) => nav.push('Growth', { id, pid, plant: p, mode, entry, name });
  async function change(fn, deleted = false) {
    if (guard.current) return;
    guard.current = true;
    lock(true);
    try {
      await fn();
      syncReminders().catch(() =>
        feedback.warning('Reminder sync pending', 'Reopen AeroGreen when connected.'),
      );
      if (deleted) nav.goBack();
      else if (skip) move(0);
      else feed.reload();
    } catch (err) {
      feedback.error('Could not update', problem(err));
      feed.reload();
    } finally {
      guard.current = false;
      lock(false);
    }
  }
  const points = entries.filter((x) => x.height != null).reverse();
  const max = Math.max(1, ...points.map((x) => Number(x.height)));
  return (
    <View style={{ gap: 14 }} pointerEvents={busy ? 'none' : 'auto'}>
      <View style={s.hero}>
        <CalendarDays size={22} color="#D5FFB2" />
        <Text style={[s.heading, { color: 'white' }]}>{name}</Text>
        <Text style={white}>
          {Math.max(0, days(p.start_day, p.finished || today()))} days ·{' '}
          {p.start_kind === 'seed' ? 'Sown' : 'Transplanted'} {p.start_day}
        </Text>
        <Text style={white}>{harvest(p)}</Text>
        {p.earliest && (
          <Text style={white}>
            Estimated · {p.earliest} to {p.latest}
          </Text>
        )}
        {!p.finished && <Btn light label="+  Add growth entry" onPress={() => edit('entry')} />}
      </View>
      {busy && <ActivityIndicator color={c.primary} />}
      {!!points.length && (
        <View style={s.card}>
          <View style={s.row}>
            <Ruler size={18} color={c.secondary} />
            <Text style={s.title}>Height · cm</Text>
          </View>
          {points.map((r) => (
            <View style={s.row} key={r.id}>
              <Text style={s.body}>{r.observed.slice(5)}</Text>
              <View style={{ flex: 1, height: 9, borderRadius: 8, backgroundColor: c.softGreen }}>
                <View
                  style={{
                    height: 9,
                    borderRadius: 8,
                    width: (100 * r.height) / max + '%',
                    backgroundColor: c.secondary,
                  }}
                />
              </View>
              <Text style={s.label}>{r.height}</Text>
            </View>
          ))}
        </View>
      )}
      <Text style={s.title}>Growth history</Text>
      {!entries.length && (
        <Text style={s.body}>No entries yet. Record a stage, measurement or photo.</Text>
      )}
      {entries.map((r) => (
        <View key={r.id} style={s.card}>
          <Text style={s.kicker}>{r.observed}</Text>
          <Text style={s.title}>
            {stages[r.stage]}
            {r.height != null ? ' · ' + r.height + ' cm' : ''}
          </Text>
          {!!r.note && <Text style={s.body}>{r.note}</Text>}
          {r.has_photo && <Photo id={id} pid={pid} eid={r.id} />}
          {!p.finished && (
            <View style={s.row}>
              <Btn style={{ flex: 1 }} light label="Edit" onPress={() => edit('entry', r)} />
              <Btn
                style={{ flex: 1 }}
                danger
                label="Delete"
                onPress={() =>
                  confirm('Delete entry?', 'The photo and notes will be deleted.', () =>
                    change(() => api.remove(id, pid, p.version, r.id)),
                  )
                }
              />
            </View>
          )}
        </View>
      ))}
      {skip > 0 && <Btn light label="Newer entries" onPress={() => move(skip - 15)} />}
      {more && <Btn light label="Older entries" onPress={() => move(skip + 15)} />}
      {!p.finished && <Btn light label="Edit planting" onPress={() => edit('plant')} />}
      <Btn
        light
        label={p.finished ? 'Reopen planting' : 'Finish planting'}
        onPress={() =>
          confirm(
            p.finished ? 'Resume tracking?' : 'Finish this planting?',
            p.finished
              ? 'Checks will resume.'
              : 'History will stay available and checks for this planting will stop.',
            () => change(() => api.finish(id, pid, p.version, !p.finished)),
          )
        }
      />
      <Btn
        danger
        label="Delete planting"
        onPress={() =>
          confirm('Delete planting?', 'This permanently removes its photos and entries.', () =>
            change(() => api.remove(id, pid, p.version), true),
          )
        }
      />
    </View>
  );
}

export default function GrowthScreen({ route, navigation: nav }) {
  const { mode = 'list', id } = route.params;
  const titles = {
    list: 'Growth journal',
    detail: 'Plant progress',
    plant: 'Planting',
    entry: 'Observation',
    notice: 'Reminders',
  };
  return (
    <Frame title={titles[mode]} onBack={() => nav.goBack()}>
      {mode === 'list' ? (
        <Journal id={id} nav={nav} />
      ) : mode === 'notice' ? (
        <Notice />
      ) : mode === 'detail' ? (
        <Detail params={route.params} nav={nav} />
      ) : (
        <Edit params={route.params} nav={nav} />
      )}
    </Frame>
  );
}
