// AeroGreen Garden polish v1
// AeroGreen Doctor4 integration
import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  Pressable,
  TextInput,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft, Leaf, Menu, Sun, Droplets, MapPin } from 'lucide-react-native';
import { useFocusEffect } from '@react-navigation/native';
import { colors as c } from '../../theme';
import { extractApiError } from '../../utils/formatters';
export const spaces = {
  balcony: 'Balcony',
  rooftop: 'Rooftop',
  backyard: 'Backyard',
  indoor: 'Indoor',
};
export const water = { low: 'Low', medium: 'Medium', high: 'High' };
export const methods = { pots: 'Pots', bags: 'Grow bags', bed: 'Soil bed', mixed: 'Mixed' };
export const crops = {
  herbs: 'Herbs',
  vegetables: 'Vegetables',
  fruits: 'Fruits',
  mixed: 'Mixed',
  unsure: 'Not sure',
};
export const levels = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  experienced: 'Experienced',
};
export const units = { ft: 'Feet', m: 'Meters' };
export const niceArea = (row) => (row.unit === 'ft' ? row.area.ft2 + ' ft²' : row.area.m2 + ' m²');
export function problem(err) {
  if (err?.response?.status === 422) {
    const issues = err.response.data?.detail;
    if (Array.isArray(issues))
      return issues
        .map((item) =>
          [item.loc?.filter((key) => key !== 'body').join(' '), item.msg].filter(Boolean).join(' · '),
        )
        .join('\n');
  }
  return extractApiError(err, 'Could not reach your gardens. Try again.');
}
export function useGardenData(fetch) {
  const [data, set] = useState(null),
    [error, fail] = useState(''),
    [attempt, retry] = useState(0);
  useFocusEffect(
    useCallback(() => {
      let live = true;
      set(null);
      fail('');
      fetch()
        .then((row) => {
          if (live) set(row);
        })
        .catch((err) => {
          if (live) fail(problem(err));
        });
      return () => {
        live = false;
      };
    }, [fetch, attempt]),
  );
  return { data, error, reload: () => retry((n) => n + 1) };
}
export function Tap({ style, ...props }) {
  return (
    <Pressable
      accessibilityRole="button"
      {...props}
      style={({ pressed }) => [style, { opacity: props.disabled ? 0.48 : pressed ? 0.72 : 1 }]}
    />
  );
}
export function Btn({ label, onPress, light, danger, disabled, style }) {
  return (
    <Tap
      onPress={onPress}
      disabled={disabled}
      style={[
        s.btn,
        light && { backgroundColor: c.softGreen },
        danger && { backgroundColor: c.errorBg },
        style,
      ]}
    >
      <Text
        style={{
          textAlign: 'center',
          color: danger ? '#922B21' : light ? c.primary : c.white,
          fontWeight: '700',
          fontSize: 15,
        }}
      >
        {label}
      </Text>
    </Tap>
  );
}
export function Field({ label, errorText, fieldRef, ...props }) {
  return (
    <View ref={fieldRef} collapsable={fieldRef?false:undefined} style={{ gap: 6, flexGrow: 1, flexShrink: 1 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput
        style={[s.input, errorText && {borderColor:"#AF3529",borderWidth:1.5,backgroundColor:"#FFF6F3"}, props.multiline && { minHeight: 90, textAlignVertical: 'top' }]}
        accessibilityLabel={errorText?label+". "+errorText:label}
        placeholderTextColor="#687B70"
        {...props}
      />
      {!!errorText && <Text accessibilityLiveRegion="polite" style={{color:"#982D21",fontSize:14,lineHeight:19}}>{errorText}</Text>}
    </View>
  );
}
export function Choice({ label, values, value, onChange }) {
  return (
    <View style={{ gap: 8 }}>
      <Text style={s.label}>{label}</Text>
      <View style={[s.row, { flexWrap: 'wrap' }]}>
        {Object.entries(values).map(([key, title]) => {
          const selected = key === value;
          return (
            <Tap
              key={key}
              accessibilityState={{ selected }}
              onPress={() => onChange(key)}
              style={[s.choice, selected && { backgroundColor: c.primary, borderColor: c.primary }]}
            >
              <Text style={{ fontWeight: '600', color: selected ? c.white : c.primary }}>
                {title}
              </Text>
            </Tap>
          );
        })}
      </View>
    </View>
  );
}
export function Frame({ header, title, onBack, action, menu = false, children, scrollRef, step, disabled = false }) {
  const Icon = menu ? Menu : ArrowLeft;
  return (
    <SafeAreaView
      edges={menu ? ['top', 'left', 'right'] : ['top', 'left', 'right', 'bottom']}
      style={{ flex: 1, backgroundColor: c.background }}
    >
      <View style={[s.row, { paddingHorizontal: 16, paddingVertical: 12, backgroundColor: c.primary }]}>
        {header || <>
        <Tap
          style={[s.icon,{backgroundColor:'rgba(255,255,255,0.16)'}]}
          disabled={disabled}
          accessibilityLabel={menu ? 'Open menu' : 'Back'}
          onPress={onBack}
        >
          <Icon color='white' size={21} />
        </Tap>
        <View style={{ flex: 1 }}>
          <Text style={[s.kicker,{color:'white'}]}>AEROGREEN / HOME GARDENER</Text>
          <Text style={[s.heading,{color:'white'}]}>{title}</Text>
        </View>
        {action || <Leaf color='white' size={25} />}
        </>}
      </View>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          ref={scrollRef} key={step}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ gap: 15, paddingHorizontal: 16, paddingTop: menu ? 16 : 0, paddingBottom: 36 }}
        >
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
export function Status({ feed }) {
  if (feed.error)
    return (
      <View style={s.card}>
        <Text style={s.body}>{feed.error}</Text>
        <Btn light label="Retry" onPress={feed.reload} />
      </View>
    );
  if (!feed.data) return <ActivityIndicator color={c.primary} />;
  return null;
}
export function Summary({ row }) {
  return (
    <>
      <View style={s.hero}>
        <Text style={[s.kicker, { color: c.softGreen }]}>
          {spaces[row.space_type].toUpperCase()} / TOTAL AREA
        </Text>
        <Text style={{ fontSize: 31, fontWeight: '800', color: c.white }}>{niceArea(row)}</Text>
        <Text style={{ fontSize: 16, color: c.softGreen }}>
          {row.length} × {row.width} {row.unit} ·{' '}
          {row.unit === 'ft'
            ? row.area.m2 + ' m²'
            : (row.area.approx_ft2 ? '≈ ' : '') + row.area.ft2 + ' ft²'}
        </Text>
      </View>
      <View style={s.card}>
        <Text style={s.heading}>{row.name}</Text>
        <View style={s.row}>
          <MapPin color={c.secondary} size={18} />
          <Text style={[s.body, { flex: 1 }]}>{row.location}</Text>
        </View>
        {row.latitude != null && (
          <Text style={s.body}>
            GPS · {row.latitude}, {row.longitude}
          </Text>
        )}
        <View style={s.row}>
          <Sun color="#AD650E" size={18} />
          <Text style={s.body}>{row.sunlight} hours of sun per day</Text>
        </View>
        <View style={s.row}>
          <Droplets color={c.secondary} size={18} />
          <Text style={s.body}>{water[row.water]} water availability</Text>
        </View>
        {[
          ['Growing method', methods[row.method]],
          ['Plant preference', crops[row.preference]],
          ['Experience', levels[row.experience]],
        ].map(([label, value]) => (
          <View key={label} style={[s.row, { justifyContent: 'space-between' }]}>
            <Text style={s.body}>{label}</Text>
            <Text style={s.label}>{value}</Text>
          </View>
        ))}
        {!!row.notes && <Text style={s.body}>{row.notes}</Text>}
      </View>
      <Text style={s.body}>
        Rectangular footprint before walkways, containers or spacing. Conditions are based on your
        entries.
      </Text>
    </>
  );
}
export const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  card: {
    backgroundColor: c.white,
    borderColor: c.border,
    borderWidth: 1,
    borderRadius: 20,
    gap: 13,
    padding: 16,
  },
  icon: {
    backgroundColor: c.white,
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heading: { color: c.textPrimary, fontWeight: '800', fontSize: 22, letterSpacing: -0.5 },
  title: { color: c.textPrimary, fontWeight: '700', fontSize: 17 },
  kicker: {
    color: c.secondary,
    fontWeight: '800',
    fontSize: 10,
    letterSpacing: 1.2,
    marginBottom: 3,
  },
  hero: { backgroundColor: c.primary, borderRadius: 22, gap: 10, padding: 20 },
  label: { fontSize: 14, fontWeight: '700', color: c.primary },
  body: { fontSize: 14, lineHeight: 21, color: '#455C4C' },
  input: {
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.background,
    paddingHorizontal: 13,
    paddingVertical: 10,
    minHeight: 48,
    borderRadius: 12,
    color: c.textPrimary,
    fontSize: 16,
  },
  btn: {
    borderRadius: 15,
    backgroundColor: c.primary,
    minHeight: 48,
    padding: 13,
    justifyContent: 'center',
    alignItems: 'center',
  },
  choice: {
    minHeight: 44,
    paddingHorizontal: 14,
    paddingVertical: 10,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 22,
  },
});
