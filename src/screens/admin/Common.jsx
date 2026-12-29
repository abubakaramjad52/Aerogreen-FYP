// AeroGreen AdminMarket 01
// AeroGreen Doctor4 integration
import React, { useCallback, useState, useRef } from 'react';
import {
  ActivityIndicator,
  AppState,
  Text,
  View,
  ScrollView,
  RefreshControl,
  StyleSheet,
  Pressable,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Menu, Bell, ArrowLeft } from 'lucide-react-native';
import { useFocusEffect } from '@react-navigation/native';
import api from '../../services/apiClient';
import { colors as c } from '../../theme';
import { ROUTES } from '../../constants/routes';
import { feedback } from '../../utils/feedback';
import { extractApiError } from '../../utils/formatters';

export const send = async (path, data, method = 'post') =>
  (await api.request({ url: '/admin/' + path, data, method })).data;
export const roleLabels = { farmer: 'Farmer', home_gardener: 'Home Gardener', agri_buyer: 'Agri Buyer' };
export const stamp = (value) => (value ? new Date(value).toLocaleString() : 'Never');
export function useData(path, params = {}, poll = false) {
  const [data, set] = useState(),
    [busy, loading] = useState(false),
    [error, fail] = useState(''),
    [key, refresh] = useState(0);
  const query = JSON.stringify(params);
  const previous = useRef('');
  const identity = path + query;
  useFocusEffect(
    useCallback(() => {
      if (previous.current !== identity) {
        previous.current = identity;
        set(undefined);
      }
      let active = true,
        running = false;
      async function read() {
        if (running) return;
        running = true;
        loading(true);
        fail('');
        try {
          const result = await api.get('/admin/' + path, { params: JSON.parse(query) });
          if (active) set(result.data);
        } catch (e) {
          if (active) fail(extractApiError(e));
        } finally {
          running = false;
          if (active) loading(false);
        }
      }
      read();
      const timer = poll
        ? setInterval(() => {
            if (AppState.currentState === 'active') read();
          }, 30000)
        : null;
      return () => {
        active = false;
        if (timer) clearInterval(timer);
      };
    }, [query, path, key, poll, identity]),
  );
  return { data, busy, error, reload: () => refresh((i) => i + 1) };
}
export function useAction() {
  const lock = useRef(false);
  const [saving, set] = useState(false);
  async function run(fn, success, after) {
    if (lock.current) return;
    lock.current = true;
    set(true);
    try {
      const result = await fn();
      feedback.success(typeof success === 'function' ? success(result) : success);
      after?.();
    } catch (e) {
      feedback.error('Could not complete action', extractApiError(e));
    } finally {
      lock.current = false;
      set(false);
    }
  }
  return { run, saving };
}
export const ask = (action, message, fn, danger = false) =>
  feedback.confirm(action + '?', message, [
    { text: 'Cancel', style: 'cancel' },
    { text: action, style: danger ? 'destructive' : 'default', onPress: fn },
  ]);
export function Tap({ style, children, ...rest }) {
  return (
    <Pressable
      accessibilityRole="button"
      {...rest}
      style={({ pressed }) => [style, (pressed || rest.disabled) && { opacity: 0.55 }]}
    >
      {children}
    </Pressable>
  );
}
export function Button({ label, onPress, light, danger, disabled, style }) {
  return (
    <Tap
      disabled={disabled}
      onPress={onPress}
      style={[
        s.button,
        light && { backgroundColor: c.softGreen },
        danger && { backgroundColor: '#FCEAE8' },
        style,
      ]}
    >
      <Text
        style={{
          fontSize: 14,
          fontWeight: '700',
          textAlign: 'center',
          color: danger ? '#9D3028' : light ? c.primary : c.white,
        }}
      >
        {label}
      </Text>
    </Tap>
  );
}
export function Input({ label, ...props }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={c.textSecondary}
        style={[s.input, props.multiline && { minHeight: 112, textAlignVertical: 'top' }]}
        {...props}
      />
    </View>
  );
}
export function Options({ items, value, choose }) {
  return (
    <View style={s.wrap}>
      {Object.entries(items).map(([k, v]) => (
        <Button key={k} label={v} light={value !== k} onPress={() => choose(k)} />
      ))}
    </View>
  );
}
export function Page({ title, nav, back = false, feed, children }) {
  const scroll = useRef();
  return (
    <SafeAreaView
      edges={back ? ['top', 'bottom', 'left', 'right'] : ['top', 'left', 'right']}
      style={{ flex: 1, backgroundColor: c.background }}
    >
      <View style={[s.row, { paddingHorizontal: 16, paddingVertical: 12, backgroundColor: "#104B36" }]}>
        <Tap
          accessibilityLabel={back ? 'Go back' : 'Open menu'}
          style={[s.icon,{backgroundColor:'rgba(255,255,255,0.16)'}]}
          onPress={() => (back ? nav.goBack() : nav.getParent().openDrawer())}
        >
          {back ? <ArrowLeft color='white' /> : <Menu color='white' />}
        </Tap>
        <View style={{ flex: 1 }}>
          <Text style={[s.tag,{color:'white'}]}>AEROGREEN / ADMIN</Text>
          <Text style={[s.heading,{color:'white'}]}>{title}</Text>
        </View>
        <Tap
          accessibilityLabel="Notifications"
          style={[s.icon,{backgroundColor:'rgba(255,255,255,0.16)'}]}
          onPress={() => nav.navigate(ROUTES.NOTIFICATIONS)}
        >
          <Bell color='white' size={20} />
        </Tap>
      </View>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          ref={scroll}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ gap: 14, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 36 }}
          refreshControl={
            feed ? (
              <RefreshControl
                refreshing={!!(feed.busy && feed.data)}
                onRefresh={feed.reload}
                colors={[c.primary]}
              />
            ) : undefined
          }
        >
          {feed?.busy && !feed.data && <ActivityIndicator color={c.primary} />}
          {!!feed?.error && (
            <View style={s.card}>
              <Text style={s.body}>{feed.error}</Text>
              <Button label="Retry" onPress={feed.reload} />
            </View>
          )}
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
export function Pager({ feed, offset, move }) {
  return (
    <>
      {feed.data?.items?.length === 0 && (
        <View style={s.card}>
          <Text style={s.body}>No records on this page.</Text>
        </View>
      )}
      <View style={s.wrap}>
        {offset > 0 && <Button label="Previous" light onPress={() => move(offset - 15)} />}
        {feed.data?.more && <Button label="Next page" onPress={() => move(offset + 15)} />}
      </View>
    </>
  );
}
export function useList(path) {
  const [offset, move] = useState(0),
    [q, set] = useState(''),
    [term, change] = useState(''),
    [state, filter] = useState('all');
  const feed = useData(path, { offset, state, q });
  const controls = (items) => (
    <View style={s.card}>
      <Input
        label={path === 'users' ? 'Name, email or phone' : 'Crop, seller or pickup area'}
        value={term}
        onChangeText={change}
        maxLength={100}
        returnKeyType="search"
        onSubmitEditing={() => {
          set(term.trim());
          move(0);
        }}
      />
      <View style={s.row}>
        <Button
          style={{ flex: 1 }}
          label="Search"
          onPress={() => {
            set(term.trim());
            move(0);
            feed.reload();
          }}
        />
        <Button
          label="Reset"
          light
          onPress={() => {
            set('');
            change('');
            filter('all');
            move(0);
          }}
        />
      </View>
      <Options
        value={state}
        items={items}
        choose={(v) => {
          filter(v);
          move(0);
        }}
      />
    </View>
  );
  return { feed, controls, pager: <Pager feed={feed} offset={offset} move={move} /> };
}
export const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  wrap: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  card: {
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 20,
    padding: 16,
    gap: 11,
  },
  hero: { backgroundColor: c.primary, borderRadius: 24, padding: 20, gap: 12 },
  icon: {
    backgroundColor: c.white,
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heading: { fontWeight: '800', color: c.textPrimary, fontSize: 22, letterSpacing: -0.6 },
  title: { fontWeight: '700', color: c.textPrimary, fontSize: 17 },
  tag: { color: c.secondary, fontSize: 10, letterSpacing: 1.4, fontWeight: '800' },
  label: { color: c.primary, fontSize: 14, fontWeight: '700' },
  body: { color: '#496051', fontSize: 14, lineHeight: 21 },
  input: {
    minHeight: 48,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: c.textPrimary,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.background,
  },
  button: {
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: c.primary,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
});
