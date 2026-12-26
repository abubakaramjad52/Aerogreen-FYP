import React, { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { ScreenHeader } from '../../components/common/ScreenHeader';
import { ROUTES } from '../../constants/routes';
import { analyticsService } from '../../services/analyticsService';
import { colors } from '../../theme';
import { extractApiError } from '../../utils/formatters';

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const soils = ['Unknown', 'Clay', 'Clay Loam', 'Loam', 'Sandy Loam', 'Sand', 'Silt Loam'];

// Ek hi component se month, season, water aur soil ke options bante hain.
function Choices({ label, items, value, onChange }) {
  return (
    <View style={s.group}>
      <Text style={s.label}>{label}</Text>
      <View style={s.row}>
        {items.map(item => (
          <Pressable
            key={item}
            accessibilityRole="radio"
            accessibilityLabel={label + ', ' + item}
            accessibilityState={{ checked: value === item }}
            onPress={() => onChange(item)}
            style={[s.chip, value === item && s.selected]}>
            <Text style={value === item ? s.chosen : s.option}>{item}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

// Khali input aur zero alag hain. Decimal comma bhi accept karo.
function readNumber(text, max) {
  const cleaned = text.trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return null;
  const n = Number(cleaned);
  return n <= max ? n : null;
}

export default function CropConditionsScreen({ navigation, route }) {
  const { geometry, areaSqm, editingFieldId, editingFieldName } = route.params || {};
  const [month, setMonth] = useState(months[new Date().getMonth()]);
  const [season, setSeason] = useState('');
  const [water, setWater] = useState('');
  const [sun, setSun] = useState('');
  const [soil, setSoil] = useState('Unknown');
  const [ph, setPh] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const point = geometry?.coordinates?.[0]?.[0];
  const back = () => navigation.goBack();

  async function analyze() {
    if (pending.current) return;
    const hours = readNumber(sun, 24);
    const acidity = readNumber(ph, 14);
    if (!season || !water) return setError('Choose a season and water availability.');
    if (hours === null) return setError('Enter sunlight between 0 and 24 hours.');
    if (ph.trim() && acidity === null) return setError('Enter a pH from 0 to 14 or leave it blank.');

    // Save the values with the analysis and keep them for retries.
    const conditions = { month, season, water, hours, soil, ph: acidity };
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      const run = await analyticsService.startAnalysisRun({
        geometry,
        crop_conditions: conditions,
        parcel_id: editingFieldId || null,
        allow_demo_fallback: true,
      });
      if (navigation.isFocused()) {
        navigation.navigate(ROUTES.POLYGON_ANALYTICS, {
          runId: run.id, initialRun: run, geometry,
          editingFieldId, editingFieldName, conditions,
        });
      }
    } catch (err) {
      setError(extractApiError(err, 'Could not start analysis. Please retry.'));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  if (!Array.isArray(point) || !Number.isFinite(point[0]) || !Number.isFinite(point[1])) {
    return (
      <SafeAreaView style={s.page}>
        <ScreenHeader title="Crop conditions" onBack={back} />
        <View style={s.content}>
          <Text style={s.note}>Draw a field boundary on the map first.</Text>
          <Button title="Back to map" onPress={back} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={s.page} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Crop conditions" subtitle="Field assessment" onBack={back} dark />
      <KeyboardAvoidingView style={s.page} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
          <Card style={s.summary}>
            <Text style={s.field}>{editingFieldName || 'Selected field'}</Text>
            {Number.isFinite(areaSqm) && (
              <Text style={s.area}>{(areaSqm / 4046.8564224).toFixed(3)} acres · {(areaSqm / 10000).toFixed(3)} ha</Text>
            )}
            <Text style={s.note}>First boundary point · {point[1].toFixed(5)}, {point[0].toFixed(5)}</Text>
          </Card>
          <Card>
            <Text style={s.title}>Planting plan</Text>
            <Choices label="Planting month" items={months} value={month} onChange={setMonth} />
            <Choices label="Season" items={['Rabi', 'Kharif', 'Other']} value={season} onChange={setSeason} />
            <Choices label="Water availability" items={['Low', 'Medium', 'High']} value={water} onChange={setWater} />
            <Text style={s.label}>Direct sunlight · hours per day</Text>
            <TextInput accessibilityLabel="Daily sunlight in hours" style={s.input}
              placeholder="0 to 24" placeholderTextColor={colors.textSecondary}
              keyboardType="decimal-pad" value={sun} onChangeText={setSun} />
          </Card>
          <Card>
            <Text style={s.title}>Soil · optional</Text>
            <Choices label="Texture" items={soils} value={soil} onChange={setSoil} />
            <Text style={s.label}>Measured soil pH</Text>
            <TextInput accessibilityLabel="Soil pH" style={s.input}
              placeholder="Leave blank if unknown" placeholderTextColor={colors.textSecondary}
              keyboardType="decimal-pad" value={ph} onChangeText={setPh} />
          </Card>
          <Text style={s.note}>Inputs are saved with this run. Scores use available reference rules only. Check local sowing dates.</Text>
          {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
          <Button title="Analyze crop suitability" loading={busy} onPress={analyze} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, gap: 16, paddingBottom: 40 },
  summary: { backgroundColor: colors.softGreen, gap: 5 },
  field: { color: colors.primary, fontWeight: '700', fontSize: 16 },
  area: { color: colors.deepPine, fontWeight: '700', fontSize: 21 },
  note: { color: colors.textPrimary, lineHeight: 20 },
  title: { fontSize: 19, fontWeight: '700', color: colors.primary, marginBottom: 18 },
  group: { marginBottom: 18 },
  label: { color: colors.textPrimary, fontWeight: '600', marginBottom: 8 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 44, minWidth: 54, alignItems: 'center', justifyContent: 'center',
    borderRadius: 12, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12 },
  selected: { backgroundColor: colors.primary, borderColor: colors.primary },
  chosen: { color: colors.white, fontWeight: '700' },
  option: { color: colors.textPrimary },
  input: { borderColor: colors.border, borderWidth: 1, borderRadius: 12,
    padding: 12, minHeight: 48, fontSize: 16, color: colors.textPrimary },
  error: { backgroundColor: colors.errorBg, color: colors.textPrimary, padding: 12 },
});
