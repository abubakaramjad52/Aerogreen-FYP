import React, { useCallback, useRef, useState } from 'react';
import { View, Text, Keyboard } from 'react-native';
import Svg, { Rect, Circle } from 'react-native-svg';
import { usePreventRemove } from '@react-navigation/native';
import { Sprout, Check } from 'lucide-react-native';
import { gardenService as api } from '../../services/gardenService';
import { feedback } from '../../utils/feedback';
import { colors as c } from '../../theme';
import {
  Frame,
  Status,
  Field,
  Choice,
  Btn,
  Tap,
  s,
  niceArea,
  methods,
  problem,
  useGardenData,
} from './GardenUI';

const palette = [
  '#136543',
  '#86AA38',
  '#C58631',
  '#437E74',
  '#764F37',
  '#517D24',
  '#A66554',
  '#344F2F',
];
const paper = { color: '#EBF9DE', lineHeight: 21 };
const metric = (x) =>
  Number(x) > 0 && Number(x) < 0.0001 ? '<0.0001' : String(+Number(x).toFixed(4));
const valid = (v) => /^\d{1,5}(\.\d{1,2})?$/.test(v) && Number(v) <= 10000;
function layoutIssues(g, axis, path, edge, items, catalog) {
  const errors = {};
  const width = g.unit === 'ft' ? 30.48 : 100;
  const across = Number(g[axis === 'length' ? 'width' : 'length']) * width;
  const along = Number(g[axis]) * width;
  const sizeMessage = (v) =>
    !v ? 'Enter 0 if you don’t need this.' : 'Use 0–10,000 cm, with up to 2 decimal places.';
  if (!valid(path)) errors.path = sizeMessage(path);
  if (!valid(edge)) errors.edge = sizeMessage(edge);
  if (!errors.edge && 2 * Number(edge) >= Math.min(across, along) - 1e-8)
    errors.edge = 'Reduce the edge space to leave room for plants.';
  if (!errors.path && !errors.edge && Number(path) + 2 * Number(edge) >= across - 1e-8)
    errors.path = 'Make the path narrower or reduce the edge space.';
  if (!items.length) errors.crops = 'Select at least one crop.';
  if (items.length > 8) errors.crops = 'Choose up to 8 crops. Deselect extra crops below.';
  for (const z of items) {
    const name = catalog.find((r) => r.code === z.code)?.name;
    if (!name) errors[z.code + '-rule'] = 'This crop is unavailable. Remove it to continue.';
    if (!/^\d{1,3}$/.test(z.shares) || Number(z.shares) < 1 || Number(z.shares) > 100)
      errors[z.code + '-shares'] = 'Use a whole number from 1 to 100.';
    const v = z.minimum_cm;
    if (v && !valid(v)) errors[z.code + '-size'] = 'Use 0–10,000 cm, with up to 2 decimal places.';
    else if (g.method !== 'bed' && !(Number(v) > 0))
      errors[z.code + '-size'] =
        'Enter the width for ' + (name || z.code) + ' in cm, greater than 0.';
  }
  return errors;
}
function Issue({ message }) {
  return message ? (
    <Text
      accessibilityLiveRegion="polite"
      style={{ color: '#982D21', fontSize: 14, lineHeight: 20 }}
    >
      {message}
    </Text>
  ) : null;
}
const initialStrip = (code) => ({ code, shares: '1', minimum_cm: '' });

export function Chart({ result: r }) {
  const scale = 320 / Math.max(r.x, r.y);
  const w = r.x * scale,
    h = r.y * scale;
  const dots = r.plants <= 240 && r.zones.every((z) => z.step * scale >= 3);
  return (
    <View style={s.card}>
      <Text style={s.kicker}>TOP VIEW / {dots ? 'PLANT CENTRES' : 'BLOCK SUMMARY'}</Text>
      <Text style={s.heading}>{r.plants} planting positions</Text>
      <Svg
        width="100%"
        height={Math.max(85, Math.min(310, h + 12))}
        viewBox={[-4, -4, w + 8, h + 8].join(' ')}
        preserveAspectRatio="xMidYMid meet"
      >
        <Rect x={0} y={0} width={w} height={h} fill="#DEE4D5" stroke="#96AC91" strokeWidth={0.7} />
        <Rect
          x={r.edge * scale}
          y={r.edge * scale}
          width={(r.x - 2 * r.edge) * scale}
          height={(r.y - 2 * r.edge) * scale}
          fill="#F6FAF0"
        />
        {r.path > 0 && (
          <Rect
            x={r.edge * scale}
            y={r.path_y * scale}
            width={(r.x - 2 * r.edge) * scale}
            height={r.path * scale}
            fill="#D4BE97"
          />
        )}
        {r.zones.map((z, i) =>
          z.grids.map((g, j) => {
            if (!g.columns || !g.rows) return null;
            const d = z.step * scale,
              x = g.x * scale,
              y = g.y * scale;
            return (
              <React.Fragment key={z.code + j}>
                <Rect
                  x={x}
                  y={y}
                  width={d * g.columns}
                  height={d * g.rows}
                  fill={palette[i]}
                  fillOpacity={dots ? 0.16 : 0.78}
                />
                {dots &&
                  Array.from({ length: g.columns * g.rows }, (_, k) => (
                    <Circle
                      key={k}
                      cx={x + ((k % g.columns) + 0.5) * d}
                      cy={y + (Math.floor(k / g.columns) + 0.5) * d}
                      r={d * 0.26}
                      fill={palette[i]}
                    />
                  ))}
              </React.Fragment>
            );
          }),
        )}
      </Svg>
      <Text style={s.body}>
        Pale areas are unused. Grey-green marks the edge.{' '}
        {r.path > 0 ? 'The sand strip is your path. ' : ''}
        {dots ? 'One dot per plant.' : 'Blocks replace dots for dense grids.'}
      </Text>
      {r.zones.map((z, i) => (
        <View key={z.code} style={s.row}>
          <View style={{ backgroundColor: palette[i], height: 32, width: 6, borderRadius: 4 }} />
          <View style={{ flex: 1 }}>
            <Text style={s.title}>
              {z.name} · {z.count}
            </Text>
            <Text style={s.body}>
              {Number(z.spacing_cm)} cm ·{' '}
              {z.grids.map((g) => g.columns + ' × ' + g.rows).join(' + ')}
            </Text>
            {z.grids.map((g, j) =>
              g.columns && g.rows ? (
                <Text key={j} style={s.body}>
                  {z.grids.length > 1 ? (j === 0 ? 'Upper' : 'Lower') + ' bed · ' : ''}First centre
                  ≈ {Number(((g.x + z.step / 2) / 100000).toFixed(2))} cm right,{' '}
                  {Number(((g.y + z.step / 2) / 100000).toFixed(2))} cm down
                </Text>
              ) : null,
            )}
            {!z.count && (
              <Text style={{ color: '#944414' }}>No fit. Increase shares or reduce clearance.</Text>
            )}
          </View>
        </View>
      ))}
      <Text style={s.body}>
        Measure each first centre from the top-left corner of the whole diagram. Repeat at the
        stated spacing across and down (columns × rows).
      </Text>
      <Text style={s.kicker}>AREA BREAKDOWN / {r.unit.toUpperCase()}²</Text>
      {Object.entries({
        total: 'Total',
        occupied: 'Plant spacing cells',
        path: 'Walking path',
        edge: 'Edge clearance',
        remaining: 'Unused inside beds',
      }).map(([k, v]) => (
        <View style={s.row} key={k}>
          <Text style={[s.body, { flex: 1 }]}>{v}</Text>
          <Text style={s.label}>{metric(r.areas[k])}</Text>
        </View>
      ))}
      <Text style={s.body}>
        Areas rounded to 4 decimals. Unused space may be split into small gaps.
      </Text>
    </View>
  );
}
function Editor({ data, navigation, reload, scroll }) {
  const { garden: g, catalog, saved, stale } = data;
  const cfg = saved?.spec;
  const [axis, rotate] = useState(cfg?.axis || 'length'),
    [path, setPath] = useState(String(cfg?.path_cm ?? 0)),
    [edge, setEdge] = useState(String(cfg?.edge_cm ?? 0));
  const [items, setItems] = useState(
    () =>
      cfg?.strips.map((z) => ({
        ...z,
        shares: String(z.shares),
        minimum_cm: Number(z.minimum_cm) ? String(z.minimum_cm) : '',
      })) || [],
  );
  const [result, display] = useState(stale ? null : saved?.result),
    [edit, mode] = useState(!saved || stale);
  const [dirty, changed] = useState(false),
    [busy, lock] = useState(false),
    working = useRef(false);
  const [exit, leave] = useState(null);
  usePreventRemove(!exit && (dirty || busy), ({ data: evt }) => {
    if (!working.current)
      feedback.confirm('Leave planner?', 'Unsaved layout changes will be lost.', [
        { text: 'Keep editing', style: 'cancel' },
        { text: 'Discard', style: 'destructive', onPress: () => leave(evt.action) },
      ]);
  });
  React.useEffect(() => {
    if (exit) navigation.dispatch(exit);
  }, [exit, navigation]);
  React.useEffect(() => {
    scroll.current?.scrollTo?.({ y: 0, animated: false });
  }, [edit, scroll]);
  const content = useRef(null),
    anchors = useRef({}),
    jump = useRef(null);
  const [checked, check] = useState(false),
    [attempt, bump] = useState(0);
  const issues = layoutIssues(g, axis, path, edge, items, catalog);
  const anchor = (k) => (node) => {
    anchors.current[k] = node;
  };
  const field = (k) => ({ errorText: checked ? issues[k] : undefined, fieldRef: anchor(k) });
  React.useEffect(() => {
    if (!attempt || !jump.current) return;
    const key = jump.current;
    jump.current = null;
    const ticket = requestAnimationFrame(() => {
      const node = anchors.current[key],
        root = content.current;
      if (node && root)
        node.measureLayout(
          root,
          (_x, y) => scroll.current?.scrollTo({ y: Math.max(0, y - 4), animated: true }),
          () => {},
        );
    });
    return () => cancelAnimationFrame(ticket);
  }, [attempt, scroll]);
  const required = g.method !== 'bed';
  function change(fn, v) {
    changed(true);
    display(null);
    fn(v);
  }
  function update(i, patch) {
    change(
      setItems,
      items.map((z, j) => (i === j ? { ...z, ...patch } : z)),
    );
  }
  function shift(i) {
    const a = [...items];
    [a[i - 1], a[i]] = [a[i], a[i - 1]];
    change(setItems, a);
  }
  function spec() {
    return {
      garden_version: g.version,
      revision: saved?.revision || null,
      path_cm: path,
      edge_cm: edge,
      axis,
      strips: items.map((z) => ({
        ...z,
        shares: Number(z.shares),
        minimum_cm: z.minimum_cm || '0',
      })),
    };
  }
  async function run(action) {
    if (working.current) return;
    working.current = true;
    lock(true);
    Keyboard.dismiss();
    try {
      if (action === 'preview') {
        check(true);
        const first = Object.keys(issues)[0];
        if (first) {
          jump.current = first;
          bump((x) => x + 1);
          return;
        }
        check(false);
        const out = await api.plan(g.id, spec());
        display(out);
        mode(false);
      } else {
        if (action === 'delete') await api.deletePlan(g.id, saved.revision);
        else await api.storePlan(g.id, { ...spec(), expected: result.zones.map((z) => z.step) });
        changed(false);
        feedback.success(action === 'delete' ? 'Layout deleted' : 'Layout saved', g.name);
        reload();
      }
    } catch (e) {
      feedback.error('Layout not updated', problem(e));
      if (e.response?.status === 409) mode(true);
    } finally {
      working.current = false;
      lock(false);
    }
  }
  function reset() {
    if (!dirty) return reload();
    feedback.confirm('Reload layout?', 'This will discard your unsaved edits.', [
      { text: 'Cancel' },
      { text: 'Reload', onPress: reload },
    ]);
  }
  return (
    <View
      ref={content}
      collapsable={false}
      pointerEvents={busy ? 'none' : 'auto'}
      style={{ gap: 14 }}
    >
      <View style={s.hero}>
        <Sprout color="#D3F098" />
        <Text style={[s.heading, { color: 'white' }]}>{g.name}</Text>
        <Text style={paper}>
          {g.length} × {g.width} {g.unit} · {niceArea(g)} · {methods[g.method]}
        </Text>
        <Text style={paper}>
          {edit
            ? 'Plan a rectangular growing space.'
            : (dirty || !saved || stale ? 'Preview · not saved' : 'Saved layout') +
              ' · Left to right along ' +
              axis}
        </Text>
      </View>
      {edit ? (
        <>
          {stale && (
            <Text style={s.body}>
              Your garden or spacing rules changed. Review the saved settings and preview again.
            </Text>
          )}
          <View style={s.card}>
            <Text style={s.title}>1 · Shape your beds</Text>
            <Choice
              value={axis}
              label="Horizontal axis and path direction"
              values={{ length: 'Length', width: 'Width' }}
              onChange={(v) => change(rotate, v)}
            />
            <Field
              {...field('path')}
              label="Centre path width (cm)"
              keyboardType="decimal-pad"
              value={path}
              onChangeText={(v) => change(setPath, v)}
            />
            <Field
              {...field('edge')}
              label="Clearance on each edge (cm)"
              keyboardType="decimal-pad"
              value={edge}
              onChangeText={(v) => change(setEdge, v)}
            />
            <Text style={s.body}>
              Zero means none. A centre path splits the growing area into two beds.
            </Text>
          </View>
          <View
            ref={anchor('crops')}
            collapsable={false}
            style={[s.card, checked && issues.crops && { borderColor: '#AF3529' }]}
          >
            <Text style={s.title}>2 · Choose crops</Text>
            <Issue message={checked && issues.crops} />
            <Text style={s.body}>
              Use a single crop for the full bed or tap several for separate strips. Check seasonal
              suitability in Recommended plants.
            </Text>
            {catalog.map((r) => {
              const on = items.some((x) => x.code === r.code);
              return (
                <Tap
                  key={r.code}
                  accessibilityState={{ selected: on }}
                  style={[
                    s.row,
                    {
                      padding: 13,
                      borderRadius: 15,
                      backgroundColor: on ? c.primary : c.softGreen,
                    },
                  ]}
                  onPress={() =>
                    change(
                      setItems,
                      on
                        ? items.filter((x) => x.code !== r.code)
                        : [...items, initialStrip(r.code)],
                    )
                  }
                >
                  <Text style={[s.label, { flex: 1 }, on && { color: 'white' }]}>{r.name}</Text>
                  <Text style={on ? paper : s.body}>
                    {Number((r.spacing_inches * 2.54).toFixed(2))} cm
                  </Text>
                  {on && <Check size={17} color="white" />}
                </Tap>
              );
            })}
          </View>
          {!!items.length && (
            <>
              <Text style={s.title}>3 · Divide the space</Text>
              <Text style={s.body}>
                Shares divide the available run. Use 2 and 1 for two thirds and one third. Spacing
                never drops below the guide.{' '}
                {required
                  ? 'Enter the larger outside dimension of one container or reserved planting square per crop. Check soil volume separately.'
                  : 'Increase the minimum for wider varieties.'}
              </Text>
            </>
          )}
          {items.map((z, i) => {
            const r = catalog.find((a) => a.code === z.code);
            return (
              <View
                ref={anchor(z.code + '-rule')}
                collapsable={false}
                style={[s.card, checked && issues[z.code + '-rule'] && { borderColor: '#AF3529' }]}
                key={z.code}
              >
                <Text style={s.title}>
                  {i + 1} · {r?.name || z.code}
                </Text>
                {r ? (
                  <Text style={s.body}>{r.note}</Text>
                ) : (
                  <Issue message={issues[z.code + '-rule']} />
                )}
                <Field
                  {...field(z.code + '-shares')}
                  label="Shares (1–100)"
                  keyboardType="number-pad"
                  value={z.shares}
                  onChangeText={(v) => update(i, { shares: v })}
                />
                <Field
                  {...field(z.code + '-size')}
                  label={required ? 'Footprint width (cm)' : 'Minimum spacing (cm, optional)'}
                  keyboardType="decimal-pad"
                  value={z.minimum_cm}
                  onChangeText={(v) => update(i, { minimum_cm: v })}
                />
                {i > 0 && <Btn light label="Move earlier" onPress={() => shift(i)} />}
                <Btn
                  light
                  label="Remove crop"
                  onPress={() =>
                    change(
                      setItems,
                      items.filter((a) => a !== z),
                    )
                  }
                />
              </View>
            );
          })}
          <Btn
            label={busy ? 'Working…' : 'Preview layout'}
            disabled={busy}
            onPress={() => run('preview')}
          />
        </>
      ) : (
        <>
          <Chart result={result} />
          <Text style={s.body}>
            Estimated capacity on a square grid. Each plant reserves a full spacing cell. No
            allowance for obstacles beyond the clearances you entered.
          </Text>
          {(dirty || !saved || stale) && (
            <Btn
              label={busy ? 'Saving…' : 'Save layout'}
              disabled={busy || result.zones.some((z) => !z.count)}
              onPress={() => run('save')}
            />
          )}
          <Btn label="Edit layout" light onPress={() => mode(true)} />
        </>
      )}
      <Btn label="Reload layout" light onPress={reset} />
      {saved && (
        <Btn
          danger
          label="Delete layout"
          onPress={() =>
            feedback.confirm(
              'Delete layout?',
              'Remove this plan and any unsaved edits. The garden stays.',
              [
                { text: 'Cancel' },
                { text: 'Delete', style: 'destructive', onPress: () => run('delete') },
              ],
            )
          }
        />
      )}
    </View>
  );
}
export default function LayoutPlanner({ navigation, route }) {
  const { id } = route.params;
  const scroll = useRef(null);
  const feed = useGardenData(useCallback(() => api.layout(id), [id]));
  return (
    <Frame scrollRef={scroll} title="Garden layout" onBack={() => navigation.goBack()}>
      <Status feed={feed} />
      {feed.data && (
        <Editor scroll={scroll} data={feed.data} navigation={navigation} reload={feed.reload} />
      )}
    </Frame>
  );
}
