import { LocateFixed, X } from 'lucide-react-native';
import GardenWeek from './GardenWeek';
import React, { useState, useRef, useCallback } from 'react';
import { Text, View, Keyboard } from 'react-native';
import { usePreventRemove } from '@react-navigation/native';
import { useLocation } from '../../hooks/useLocation';
import { feedback } from '../../utils/feedback';
import { gardenService } from '../../services/gardenService';
import { colors as c } from '../../theme';
import {
  Frame,
  Tap,
  Status,
  Field,
  Choice,
  Btn,
  Summary,
  s,
  units,
  spaces,
  water,
  methods,
  levels,
  crops,
  useGardenData,
  problem,
} from './GardenUI';

const empty = {
  name: '',
  space_type: '',
  length: '',
  width: '',
  unit: 'ft',
  sunlight: '',
  water: '',
  method: '',
  preference: '',
  experience: '',
  location: '',
  latitude: null,
  longitude: null,
  notes: '',
};
const steps = ['Your space', 'Growing conditions', 'Review your garden'];
export default function GardenForm({ navigation, route }) {
  const id = route.params?.id;
  const read = useCallback(() => (id ? gardenService.get(id) : Promise.resolve(empty)), [id]);
  const feed = useGardenData(read);
  if (!feed.data)
    return (
      <Frame title="Garden" onBack={() => navigation.goBack()}>
        <Status feed={feed} />
      </Frame>
    );
  return <Editor key={id || 'new'} id={id} initial={feed.data} navigation={navigation} />;
}

function Editor({ id, initial, navigation }) {
  const start = Object.fromEntries(Object.keys(empty).map((k) => [k, initial[k]]));
  const [form, set] = useState(start),
    [step, move] = useState(0),
    [review, preview] = useState(null),
    [busy, lock] = useState(false);
  const [saved, done] = useState(false);
  const working = useRef(false);
  const { fetchCurrentLocation, loading } = useLocation();
  const dirty = Object.keys(empty).some((k) => start[k] !== form[k]);
  const [exit, allowExit] = useState(null);
  usePreventRemove(!exit && !saved && (dirty || busy || loading), ({ data }) => {
    if (busy || loading) return;
    feedback.confirm('Discard changes?', 'Your unsaved garden details will be lost.', [
      { text: 'Keep editing', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: () => allowExit(data.action) },
    ]);
  });
  React.useEffect(() => {
    if (exit) navigation.dispatch(exit);
    else if (saved) navigation.goBack();
  }, [exit, saved, navigation]);
  function update(patch) {
    preview(null);
    set((old) => ({ ...old, ...patch }));
  }
  function input(k, label, props = {}) {
    return (
      <Field label={label} value={form[k]} onChangeText={(v) => update({ [k]: v })} {...props} />
    );
  }
  function options(k, label, values) {
    return (
      <Choice label={label} values={values} value={form[k]} onChange={(v) => update({ [k]: v })} />
    );
  }
  function unitChange(unit) {
    if (unit === form.unit) return;
    const reset = () => update({ unit, length: '', width: '' });
    if (!form.length && !form.width) return reset();
    feedback.confirm(
      'Switch to ' + units[unit].toLowerCase() + '?',
      'Both measurements will clear. Enter the dimensions in the new unit.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Switch units', onPress: reset },
      ],
    );
  }
  const [gpsAttempt, refreshWeek] = useState(0);
  const [hint, suggest] = useState(null);
  const [accepted, confirmLabel] = useState(false);
  const mismatch = hint?.city && form.location.trim().toLowerCase() !== hint.city.toLowerCase();
  React.useEffect(() => {
    let live = true;
    confirmLabel(false);
    suggest(null);
    if (form.latitude != null) {
      gardenService
        .nearby(Number(form.latitude), Number(form.longitude))
        .then((place) => {
          if (live) suggest(place || { missing: true });
        })
        .catch(() => {
          if (live) suggest({ failed: true });
        });
    }
    return () => {
      live = false;
    };
  }, [form.latitude, form.longitude]);
  async function locate() {
    if (working.current) return;
    working.current = true;
    try {
      const pos = await fetchCurrentLocation(true);
      if (!pos) throw Error();
      update({ latitude: pos.latitude.toFixed(6), longitude: pos.longitude.toFixed(6) });
      refreshWeek((n) => n + 1);
    } catch {
      feedback.warning('Location unavailable', 'You can still enter the garden area manually.');
    } finally {
      working.current = false;
    }
  }
  function check() {
    const valid = (x) => /^\d+(\.\d{1,3})?$/.test(x.trim()) && Number(x) > 0 && Number(x) < 1000000;
    if (step === 0 && form.latitude != null && (!hint || ((mismatch || !hint.city) && !accepted)))
      return 'Review the nearby city or clear GPS before continuing.';
    if (!form.name.trim() || !form.space_type || !form.location.trim())
      return 'Enter a name, choose a space type and add a location.';
    if (!valid(form.length) || !valid(form.width))
      return 'Use positive length and width below 1,000,000 with up to three decimal places.';
    if (step === 0) return null;
    if (!/^\d+(\.\d{1,2})?$/.test(form.sunlight.trim()) || Number(form.sunlight) > 24)
      return 'Enter 0 to 24 sunlight hours, using up to two decimal places.';
    if (!form.water || !form.method || !form.experience || !form.preference)
      return 'Choose water availability, growing method, plant preference and experience.';
  }
  async function next() {
    if (working.current || saved) return;
    Keyboard.dismiss();
    const issue = check();
    if (issue) return feedback.warning('Check your garden', issue);
    if (step === 0) return move(1);
    working.current = true;
    lock(true);
    try {
      if (step === 1) {
        const result = await gardenService.preview(form);
        preview(result);
        move(2);
      } else {
        if (!review) return move(1);
        const result = await gardenService.save(
          id,
          id ? { ...form, version: initial.version } : form,
        );
        feedback.success(
          id ? 'Garden updated' : 'Garden saved',
          result.layout_update || result.name,
        );
        done(true);
      }
    } catch (e) {
      if (e.response?.status === 422) move(1);
      feedback.error(
        step === 2 ? 'Could not confirm save' : 'Could not check garden',
        problem(e) + (step === 2 && !e.response ? ' Check My Gardens before trying again.' : ''),
      );
    } finally {
      working.current = false;
      lock(false);
    }
  }
  function back() {
    if (!working.current) {
      if (step > 0) move(step - 1);
      else navigation.goBack();
    }
  }
  return (
    <Frame
      title={id ? 'Edit garden' : 'Create garden'}
      step={step}
      disabled={busy || loading}
      onBack={back}
    >
      <View style={s.row}>
        {steps.map((text, i) => (
          <View
            key={text}
            style={{
              flex: 1,
              height: 5,
              borderRadius: 4,
              backgroundColor: i <= step ? c.secondary : c.border,
            }}
          />
        ))}
      </View>
      <Text style={s.kicker}>
        STEP {step + 1} OF 3 / {steps[step].toUpperCase()}
      </Text>
      <View pointerEvents={busy ? 'none' : 'auto'} style={{ gap: 14 }}>
        {step === 0 && (
          <>
            <View style={s.card}>
              {input('name', 'Garden name', { maxLength: 80, placeholder: 'e.g. Kitchen herbs' })}
              {options('space_type', 'Where do you grow?', spaces)}
              <Choice
                label="Measurement unit"
                values={units}
                value={form.unit}
                onChange={unitChange}
              />
              <View style={s.row}>
                {input('length', 'Length (' + form.unit + ')', {
                  keyboardType: 'decimal-pad',
                  placeholder: 'e.g. 10',
                })}
                {input('width', 'Width (' + form.unit + ')', {
                  keyboardType: 'decimal-pad',
                  placeholder: 'e.g. 6',
                })}
              </View>
              <Text style={s.body}>
                Measure one rectangular area. Use the same unit on both sides.
              </Text>
            </View>
            <View style={s.card}>
              <Field
                label="City or area"
                maxLength={120}
                value={form.location}
                placeholder="e.g. Lahore"
                onChangeText={(v) => {
                  confirmLabel(false);
                  update({ location: v });
                }}
              />
              {form.latitude != null && (
                <View
                  style={{ padding: 13, gap: 10, backgroundColor: c.softGreen, borderRadius: 16 }}
                >
                  <Text style={s.label}>
                    {!hint
                      ? 'Checking GPS…'
                      : hint.city
                        ? 'Nearest city · ' +
                          hint.city +
                          ', ' +
                          hint.country +
                          ' (' +
                          hint.km +
                          ' km)'
                        : hint.failed
                          ? 'City lookup unavailable'
                          : 'No city centre found within 20 km'}
                  </Text>
                  {hint?.city && (
                    <Text style={s.body}>Approximate distance to the city centre</Text>
                  )}
                  {hint && (mismatch || !hint.city) && (
                    <>
                      <Text style={s.body}>
                        {mismatch && form.location.trim() ? 'City labels differ. ' : ''}Weather
                        follows the saved coordinates even if you keep your label.
                      </Text>
                      {hint.city && (
                        <Btn
                          label={'Use ' + hint.city}
                          onPress={() => update({ location: hint.city })}
                        />
                      )}
                      {!!form.location.trim() && (
                        <Btn
                          light
                          label={accepted ? 'Label confirmed' : 'Keep my label and GPS'}
                          onPress={() => confirmLabel(true)}
                        />
                      )}
                    </>
                  )}
                </View>
              )}
              <Text style={s.body}>
                Use GPS at your garden. Rounded coordinates are shared for the forecast.
              </Text>
              {form.latitude != null && (
                <Text style={s.label}>
                  GPS · {form.latitude}, {form.longitude}
                </Text>
              )}
              <View style={s.row}>
                <Tap
                  accessibilityLabel="Use current GPS"
                  disabled={loading}
                  onPress={locate}
                  style={[
                    s.row,
                    {
                      flex: 1,
                      minHeight: 44,
                      justifyContent: 'center',
                      gap: 5,
                      borderRadius: 13,
                      backgroundColor: c.primary,
                    },
                  ]}
                >
                  <LocateFixed color={c.white} size={16} />
                  <Text style={{ fontSize: 13, fontWeight: '700', color: c.white }}>
                    {loading ? 'Locating…' : 'Use GPS'}
                  </Text>
                </Tap>
                <Tap
                  accessibilityLabel="Clear coordinates"
                  disabled={loading || form.latitude == null}
                  style={[
                    s.row,
                    {
                      flex: 1,
                      minHeight: 44,
                      justifyContent: 'center',
                      gap: 5,
                      borderRadius: 13,
                      backgroundColor: c.softGreen,
                    },
                  ]}
                  onPress={() => {
                    suggest(null);
                    refreshWeek(0);
                    update({ latitude: null, longitude: null });
                  }}
                >
                  <X color={c.primary} size={16} />
                  <Text style={[s.label, { fontSize: 13 }]}>Clear GPS</Text>
                </Tap>
              </View>
              {form.latitude != null && !loading && (
                <GardenWeek
                  key={[form.latitude, form.longitude, gpsAttempt].join('/')}
                  place={hint?.city ? 'Near ' + hint.city + ', ' + hint.country : 'Garden GPS'}
                  lat={form.latitude}
                  lon={form.longitude}
                  automatic={gpsAttempt > 0}
                />
              )}
            </View>
          </>
        )}
        {step === 1 && (
          <View style={s.card}>
            {input('sunlight', 'Direct sunlight · hours per day', {
              keyboardType: 'decimal-pad',
              placeholder: 'e.g. 5.5',
            })}
            {options('water', 'Water availability', water)}
            {options('method', 'Growing method', methods)}
            {options('preference', 'Plant preference', crops)}
            {options('experience', 'Gardening experience', levels)}
            {input('notes', 'Notes (optional)', {
              multiline: true,
              maxLength: 600,
              placeholder: 'Shade, access or other details',
            })}
          </View>
        )}
        {step === 2 && review && <Summary row={review} />}
      </View>
      <Btn
        label={
          busy
            ? 'Please wait…'
            : step === 0
              ? 'Continue'
              : step === 1
                ? 'Review area & details'
                : id
                  ? 'Save changes'
                  : 'Save garden'
        }
        onPress={next}
        disabled={loading || busy || saved || (step === 2 && !!id && !dirty)}
      />
      {step > 0 && <Btn light label="Back to edit" onPress={back} disabled={busy} />}
    </Frame>
  );
}
