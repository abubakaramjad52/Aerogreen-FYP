import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  Pressable,
  TextInput,
  ScrollView,
  Image,
  Linking,
  ActivityIndicator,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import {
  Leaf,
  Bell,
  BookOpen,
  Calendar,
  ChevronDown,
  ChevronRight,
  Check,
  Plus,
  Search,
  ExternalLink,
  Camera,
  Edit3,
  EyeOff,
} from 'lucide-react-native';
import api from '../../services/apiClient';
import doctor from '../../services/cropDoctorService';
import { ScreenHeader } from '../common/ScreenHeader';
import { ROUTES } from '../../constants/routes';
import { extractApiError } from '../../utils/formatters';
import {
  capturePlantPhotoFromCamera,
  pickPlantPhotoFromGallery,
} from '../../utils/plantImagePicker';
const green = '#104B36',
  soft = '#E7F4E9';
const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 7, flexWrap: 'wrap' },
  box: {
    padding: 14,
    gap: 10,
    borderWidth: 1,
    borderColor: '#DCE9DE',
    borderRadius: 18,
    backgroundColor: 'white',
    marginBottom: 10,
  },
  h: { color: '#123C2B', fontSize: 17, fontWeight: '800' },
  p: { fontSize: 14, color: '#405A4C', lineHeight: 21 },
  small: { color: '#486B56', fontSize: 12, lineHeight: 18 },
  btn: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: soft,
    borderRadius: 13,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 6,
  },
  label: { fontSize: 13, fontWeight: '700', color: green, flexShrink: 1 },
  input: {
    borderWidth: 1,
    borderColor: '#C9DCCF',
    padding: 11,
    color: '#173725',
    borderRadius: 12,
    backgroundColor: '#FAFCF9',
    minHeight: 44,
  },
  warn: {
    color: '#8C410D',
    lineHeight: 20,
    backgroundColor: '#FFF5E2',
    borderRadius: 12,
    padding: 10,
  },
});
const date = (t) => new Date(t).toLocaleString();
const path = '/doctor-care/';
function Btn({ label, icon: I, go, main, disabled, wide }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={go}
      style={({ pressed }) => [
        s.btn,
        wide && { flex: 1 },
        main && { backgroundColor: green },
        (pressed || disabled) && { opacity: 0.5 },
      ]}
    >
      {I && <I size={17} color={main ? 'white' : green} />}
      <Text style={[s.label, main && { color: 'white' }]}>{label}</Text>
    </Pressable>
  );
}
function Guide({ g }) {
  const [open, set] = useState(false),
    [err, error] = useState(false);
  return (
    <View style={{ gap: 8 }}>
      <View style={s.row}>
        <Leaf size={17} color={green} />
        <Text style={s.h}>{g.title}</Text>
      </View>
      <Text style={s.label}>If confirmed</Text>
      <Text style={s.p}>{g.action}</Text>
      <Btn
        icon={open ? ChevronDown : ChevronRight}
        label={open ? 'Less detail' : 'Signs, prevention & source'}
        go={() => set(!open)}
      />
      {open && (
        <>
          <Text style={s.label}>Common signs · check in person</Text>
          <Text style={s.p}>{g.signs}</Text>
          <Text style={s.label}>Possible cause</Text>
          <Text style={s.p}>{g.cause}</Text>
          <Text style={s.label}>Prevention</Text>
          <Text style={s.p}>{g.prevent}</Text>
          <Text style={s.small}>
            {g.origin} · {g.checked} · {g.source.split('/')[2]}
          </Text>
          <Btn
            label="Read reference"
            icon={ExternalLink}
            go={() => Linking.openURL(g.source).catch(() => error(true))}
          />
          {err && (
            <Text selectable style={s.p}>
              {g.source}
            </Text>
          )}
        </>
      )}
      <Text style={s.small}>
        General guidance. Confirm with a local crop adviser before treatment.
      </Text>
    </View>
  );
}
export function Shortcuts({ navigation: n }) {
  return (
    <View style={[s.row, { marginBottom: 16 }]}>
      <Btn
        wide
        icon={Calendar}
        label="Care plans"
        go={() => n.navigate('DoctorPlans4')}
      />
      <Btn
        wide
        icon={BookOpen}
        label="Care library"
        go={() => n.navigate('DoctorLibrary4')}
      />
    </View>
  );
}
function Photo({ item, label }) {
  return (
    <View style={{ flex: 1, gap: 4 }}>
      <Text style={s.label}>{label}</Text>
      <Image
        source={doctor.getPrivateImageSource(item.image)}
        style={{
          width: '100%',
          height: 105,
          backgroundColor: soft,
          borderRadius: 12,
        }}
        resizeMode="contain"
      />
      <Text style={s.p}>{item.name}</Text>
      <Text style={s.small}>{date(item.date)}</Text>
      <Text style={s.small}>
        {item.model?.startsWith('b0-test-') ? 'B0 test' : 'Pilot'}
        {item.score != null ? ' · ' + Number(item.score).toFixed(1) + '%' : ''}
      </Text>
    </View>
  );
}
export function CarePanel({ report, navigation: n }) {
  const [data, set] = useState(null),
    [edit, show] = useState(false),
    [busy, wait] = useState(false),
    [err, error] = useState(''),
    [note, type] = useState(''),
    [due, when] = useState(null),
    [link, select] = useState(null),
    [options, list] = useState(null),
    [msg, say] = useState('');
  const url = path + 'reports/' + report.id;
  function sync(d) {
    set(d);
    type(d.plan?.note || '');
    when(d.plan?.due || null);
    select(d.plan?.follow || null);
    list(null);
  }
  function load() {
    error('');
    api
      .get(url)
      .then((r) => sync(r.data))
      .catch((e) => error(extractApiError(e)));
  }
  const editing = React.useRef(false);
  React.useEffect(() => {
    editing.current = edit;
  }, [edit]);
  useFocusEffect(
    useCallback(() => {
      if (editing.current) return;
      let active = true;
      error('');
      set(null);
      api
        .get(url)
        .then((r) => {
          if (active) sync(r.data);
        })
        .catch((e) => {
          if (active) error(extractApiError(e));
        });
      return () => {
        active = false;
      };
    }, [url]),
  );
  async function save(done) {
    if (busy) return;
    wait(true);
    error('');
    say('');
    try {
      const r = await api.put(url, {
        note,
        due,
        done,
        version: data.plan?.version || 0,
        follow: link?.id || null,
      });
      sync(r.data);
      show(false);
      say(done ? 'Check completed. Reminder off.' : 'Care plan saved.');
    } catch (e) {
      error(extractApiError(e));
    } finally {
      wait(false);
    }
  }
  async function getOptions() {
    try {
      error('');
      list((await api.get(url + '/options')).data);
    } catch (e) {
      error(extractApiError(e));
    }
  }
  async function pick(fn) {
    try {
      const imageAsset = await fn();
      if (imageAsset)
        n.navigate(ROUTES.CROP_DOCTOR_PREVIEW, {
          imageAsset,
          presetPlantType: ['Tomato', 'Potato'].includes(report.plant_type)
            ? report.plant_type
            : '',
        });
    } catch (e) {
      error(extractApiError(e));
    }
  }
  const plan = data?.plan;
  return (
    <View style={s.box}>
      {data?.guide ? (
        <Guide g={data.guide} />
      ) : data ? (
        <Text style={s.p}>
          No disease-specific advice for this result. Record observations or
          check again with a clearer photo.
        </Text>
      ) : !err ? (
        <ActivityIndicator color={green} />
      ) : null}
      {plan?.changed && (
        <Text style={s.warn}>
          Advice changed since you saved. Review the current guidance.
        </Text>
      )}
      {data && (
        <>
          <View
            style={[
              s.row,
              { borderTopWidth: 1, borderColor: soft, paddingTop: 10 },
            ]}
          >
            <Calendar size={18} color={green} />
            <Text style={s.h}>My care plan</Text>
          </View>
          {plan && !edit && (
            <>
              <Text style={s.p}>
                {plan.done
                  ? 'Completed'
                  : plan.due
                    ? (plan.notified ? 'Reminder sent · ' : 'Recheck · ') +
                      date(plan.due)
                    : 'No reminder'}
              </Text>
              {!!plan.note && <Text style={s.p}>{plan.note}</Text>}
              {plan.follow && (
                <>
                  <View style={s.row}>
                    <Photo label="Earlier" item={data.scan} />
                    <Photo label="Follow-up" item={plan.follow} />
                  </View>
                  <Text style={s.small}>
                    Compare the same plant in similar light. Scores do not
                    measure recovery.
                  </Text>
                  <Btn
                    label="Open follow-up report"
                    go={() =>
                      n.push(ROUTES.CROP_DOCTOR_REPORT_DETAILS, {
                        reportId: plan.follow.id,
                      })
                    }
                  />
                </>
              )}
            </>
          )}
          <Btn
            icon={edit ? ChevronDown : plan ? Edit3 : Plus}
            label={
              edit
                ? 'Cancel changes'
                : plan
                  ? 'Edit plan & compare'
                  : 'Create care plan'
            }
            go={() => {
              sync(data);
              say('');
              show(!edit);
            }}
            disabled={busy}
          />
          {edit && (
            <>
              <TextInput
                placeholderTextColor="#637969"
                placeholder="What did you observe or change?"
                style={s.input}
                multiline
                maxLength={800}
                value={note}
                onChangeText={type}
              />
              <Text style={s.label}>In-app recheck reminder</Text>
              <View style={s.row}>
                {[
                  [1, '1 min'],
                  [1440, '1 day'],
                  [4320, '3 days'],
                  [10080, '7 days'],
                  [0, 'Off'],
                ].map(([m, t]) => (
                  <Btn
                    key={t}
                    label={t}
                    go={() =>
                      when(
                        m
                          ? new Date(Date.now() + m * 60000).toISOString()
                          : null,
                      )
                    }
                  />
                ))}
              </View>
              <Text style={s.small}>
                {due ? date(due) : 'Off'} · Appears in Notifications while the
                server runs.
              </Text>
              <Btn label="Compare a newer scan" icon={Search} go={getOptions} />
              {options && (
                <>
                  <Text style={s.small}>
                    {options.length
                      ? 'Select the same plant. Only later scans of this crop appear.'
                      : 'No newer scan yet. Save first, scan the same crop, then reopen this plan to link it.'}
                  </Text>
                  {options.map((o) => (
                    <Btn
                      key={o.id}
                      label={o.name + ' · ' + date(o.date)}
                      main={link?.id === o.id}
                      go={() => select(o)}
                    />
                  ))}
                </>
              )}
              {link && (
                <Btn label="Unlink comparison" go={() => select(null)} />
              )}
              <Btn
                main
                icon={Check}
                disabled={busy}
                label={
                  busy ? 'Saving…' : plan?.done ? 'Reopen plan' : 'Save plan'
                }
                go={() => save(false)}
              />
            </>
          )}
          {plan && !edit && !plan.done && (
            <>
              <Text style={s.small}>
                Scan the same plant again. Then open this plan and select Edit
                plan &amp; compare to link the new report.
              </Text>
              <View style={s.row}>
                <Btn
                  wide
                  label="Camera"
                  icon={Camera}
                  go={() => pick(capturePlantPhotoFromCamera)}
                />
                <Btn
                  wide
                  label="Gallery"
                  go={() => pick(pickPlantPhotoFromGallery)}
                />
              </View>
              <Btn
                disabled={busy}
                label="Mark complete"
                icon={Check}
                go={() => save(true)}
              />
            </>
          )}
        </>
      )}
      {!!msg && <Text style={s.label}>{msg}</Text>}
      {!!err && (
        <>
          <Text style={s.warn}>{err}</Text>
          <Btn
            label="Reload plan"
            go={() => {
              show(false);
              load();
            }}
          />
        </>
      )}
    </View>
  );
}
const fields = {
  title: 'Condition',
  cause: 'Cause / scientific name',
  signs: 'Common signs',
  action: 'If confirmed · non-chemical care',
  prevent: 'Prevention',
  source: 'HTTPS reference',
};
function Editor({ item, exit }) {
  const [crop, setCrop] = useState(item.crop),
    [sheet, set] = useState(item.sheet),
    [checked, confirm] = useState(false),
    [busy, wait] = useState(false),
    [err, error] = useState('');
  const dirty =
    JSON.stringify(item.sheet) !== JSON.stringify(sheet) || item.code === 'new';
  async function save(op) {
    if (busy) return;
    wait(true);
    try {
      await api.put('/admin/doctor-care/' + item.code, {
        crop,
        version: item.version,
        sheet,
        reviewed: checked,
        op,
      });
      exit(true);
    } catch (e) {
      error(extractApiError(e));
      wait(false);
    }
  }
  return (
    <View style={s.box}>
      <Text style={s.h}>
        {item.code === 'new'
          ? 'New library entry'
          : item.crop + ' · ' + item.code}
      </Text>
      <Text style={s.small}>
        New entries are library-only. Verify crop, symptoms and local relevance.
        No chemical doses. Saving a draft keeps any live version available.
      </Text>
      {item.code === 'new' && (
        <TextInput
          style={s.input}
          placeholder="Crop"
          placeholderTextColor="#627369"
          onChangeText={setCrop}
          value={crop}
        />
      )}
      {Object.entries(fields).map(([k, t]) => (
        <View key={k}>
          <Text style={s.label}>{t}</Text>
          <TextInput
            multiline
            style={s.input}
            value={sheet[k] || ''}
            onChangeText={(v) => {
              confirm(false);
              set({ ...sheet, [k]: v });
            }}
          />
        </View>
      ))}
      <Btn label="Save draft" disabled={busy} main go={() => save('draft')} />
      {!dirty && (
        <>
          <Btn
            label="Open source"
            icon={ExternalLink}
            go={() =>
              Linking.openURL(sheet.source).catch(() =>
                error('Cannot open reference.'),
              )
            }
          />
          <Btn
            label={
              checked ? 'Review confirmed' : 'I checked the source and guidance'
            }
            main={checked}
            icon={Check}
            go={() => confirm(!checked)}
          />
          <Btn
            label="Publish reviewed draft"
            disabled={!checked || busy}
            go={() => save('publish')}
          />
        </>
      )}
      {item.published && (
        <Btn
          icon={EyeOff}
          label="Disable live guide"
          disabled={busy || dirty}
          go={() => save('disable')}
        />
      )}
      {!!err && <Text style={s.warn}>{err}</Text>}
      <Btn label="Back to list" disabled={busy} go={() => exit(false)} />
    </View>
  );
}
export function CareScreen({ navigation: n, route }) {
  const admin = route.name === 'StaffCare4',
    plans = route.name === 'DoctorPlans4';
  const [rows, set] = useState(null),
    [err, error] = useState(''),
    [q, search] = useState(''),
    [item, open] = useState(null);
  const url = admin
    ? '/admin/doctor-care'
    : path + (plans ? 'plans' : 'library');
  const load = useCallback(() => {
    let live = true;
    error('');
    api
      .get(url)
      .then((r) => {
        if (live) set(r.data);
      })
      .catch((e) => {
        if (live) error(extractApiError(e));
      });
    return () => {
      live = false;
    };
  }, [url]);
  useFocusEffect(load);
  const filtered = (rows || []).filter((x) =>
    [x.crop, x.title, x.sheet?.title, x.scan?.plant, x.scan?.name]
      .join(' ')
      .toLowerCase()
      .includes(q.trim().toLowerCase()),
  );
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#F4F8F4' }}>
      <ScreenHeader
        title={
          admin ? 'Disease advisories' : plans ? 'Care plans' : 'Care library'
        }
        onBack={() => (item ? open(null) : n.goBack())}
      />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          key={item?.code || 'list'}
          contentContainerStyle={{ padding: 14, gap: 8, paddingBottom: 54 }}
          keyboardShouldPersistTaps="handled"
        >
          {item && admin ? (
            <Editor
              item={item}
              exit={(saved) => {
                open(null);
                if (saved) {
                  set(null);
                  load();
                }
              }}
            />
          ) : (
            <>
              {!!err && (
                <>
                  <Text style={s.warn}>{err}</Text>
                  <Btn label="Retry" go={load} />
                </>
              )}
              {!rows && !err && <ActivityIndicator color={green} />}
              {admin && (
                <Btn
                  main
                  label="Add library guide"
                  icon={Plus}
                  go={() =>
                    open({ sheet: {}, crop: '', code: 'new', version: 0 })
                  }
                />
              )}
              <TextInput
                value={q}
                onChangeText={search}
                style={s.input}
                placeholderTextColor="#627369"
                placeholder="Find crop or condition"
              />
              {rows && !filtered.length && (
                <Text style={s.p}>
                  {plans
                    ? 'No matching plans. Open a scan report to create one.'
                    : 'No matching guides.'}
                </Text>
              )}
              {filtered.map((x) =>
                plans ? (
                  <Pressable
                    key={x.scan.id}
                    accessibilityRole="button"
                    style={s.box}
                    onPress={() =>
                      n.push(ROUTES.CROP_DOCTOR_REPORT_DETAILS, {
                        reportId: x.scan.id,
                      })
                    }
                  >
                    <Text style={s.h}>
                      {x.scan.plant} · {x.scan.name}
                    </Text>
                    <Text style={s.p}>
                      {x.done
                        ? 'Completed'
                        : x.due
                          ? 'Check · ' + date(x.due)
                          : 'No reminder'}{' '}
                      ›
                    </Text>
                  </Pressable>
                ) : (
                  <View key={x.code} style={s.box}>
                    <Pressable
                      accessibilityRole="button"
                      style={s.row}
                      onPress={() => open(item?.code === x.code ? null : x)}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={s.label}>{x.crop}</Text>
                        <Text style={s.h}>{x.title || x.sheet?.title}</Text>
                        {admin && (
                          <Text style={s.small}>
                            {x.published ? 'Published' : 'Offline'}
                            {x.pending ? ' · Draft' : ''} · v{x.version}
                          </Text>
                        )}
                      </View>
                      {admin ? (
                        <Edit3 size={18} color={green} />
                      ) : (
                        <ChevronDown size={18} color={green} />
                      )}
                    </Pressable>
                    {!admin && item?.code === x.code && <Guide g={x} />}
                  </View>
                ),
              )}
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
