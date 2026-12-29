// AeroGreen Hybrid5E 01
import {HybridPreview} from './Hybrid5E';
import React, { useState, useEffect } from 'react';
import {
  Image,
  View,
  Text,
  Pressable,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import {
  Camera,
  Image as Gallery,
  Check,
  Leaf,
  ChevronDown,
  ChevronUp,
  Pencil,
  FlaskConical,
  AlertCircle,
} from 'lucide-react-native';
import { cropDoctorService } from '../../../services/cropDoctorService';
import { ROUTES } from '../../../constants/routes';
import { validateSelectedPlantImage } from '../../../utils/imageValidation';
import { extractApiError } from '../../../utils/formatters';

const green = '#075537',
  ink = '#12372B',
  mint = '#E7F5E9';
const s = StyleSheet.create({
  box: {
    backgroundColor: '#fff',
    borderRadius: 20,
    borderColor: '#D7E7DA',
    borderWidth: 1,
    padding: 16,
    gap: 12,
    marginBottom: 14,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  action: {
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 14,
    backgroundColor: mint,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 6,
  },
  label: { fontSize: 14, fontWeight: '700', color: green, flexShrink: 1 },
  title: { fontWeight: '800', fontSize: 21, color: ink },
  body: { fontSize: 14, color: '#456253', lineHeight: 21 },
  photo: {
    width: '100%',
    height: 208,
    backgroundColor: '#F1F7F2',
    borderRadius: 15,
  },
  warning: { color: '#814008', fontSize: 14, lineHeight: 20, flex: 1 },
});
function Action({
  label,
  icon: Icon,
  onPress,
  active = false,
  wide = false,
  disabled = false,
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled, selected: active }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.action,
        wide && { flexGrow: 1 },
        active && { backgroundColor: green },
        (pressed || disabled) && { opacity: 0.55 },
      ]}
    >
      {Icon && <Icon size={17} color={active ? 'white' : green} />}
      <Text style={[s.label, active && { color: 'white' }]}>{label}</Text>
    </Pressable>
  );
}

export function TestPanel({
  asset,
  navigation,
  retake,
  gallery,
  initialCrop,
  demo,locked,
  children,
}) {
  const [hybridReady,setHybridReady]=useState(false);
  const [crops, setCrops] = useState([]);
  const [test, setTest] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    if (__DEV__)
      cropDoctorService
        .b0Status()
        .then((data) => {
          if (live && data.enabled && data.crops?.length) {
            setHybridReady(data.hybrid===true); setCrops(data.crops);
            setTest(Boolean(initialCrop));
          }
        })
        .catch(() => {});
    return () => {
      live = false;
    };
  }, [initialCrop]);
  if (demo) return children;
  return (
    <>
      {crops.length > 0 && (
        <View style={[s.row, { marginBottom: 14 }]}>
          <Action
            label="Pilot"
            icon={Leaf}
            wide
            active={!test}
            disabled={busy||locked}
            onPress={() => setTest(false)}
          />
          <Action
            label="B0 test"
            icon={FlaskConical}
            wide
            active={test===true}
            disabled={busy||locked}
            onPress={() => setTest(true)}
          />
          {hybridReady && <Action label="Hybrid" icon={Leaf} wide active={test==='hybrid'} disabled={busy||locked} onPress={()=>setTest('hybrid')}/>}
        </View>
      )}
      {test==='hybrid' && hybridReady ? <HybridPreview key={asset?.uri} {...{asset,navigation,retake,gallery,busy,setBusy}} /> : test ? (
        <Preview
          key={asset?.uri}
          {...{
            asset,
            navigation,
            retake,
            gallery,
            crops,
            initialCrop,
            busy,
            setBusy,
          }}
        />
      ) : (
        children
      )}
    </>
  );
}

function Preview({
  asset,
  navigation,
  retake,
  gallery,
  crops,
  initialCrop,
  busy,
  setBusy,
}) {
  const [crop, setCrop] = useState(initialCrop || '');
  const [open, setOpen] = useState(Boolean(initialCrop));
  const [checked, setChecked] = useState(false);
  const [error, setError] = useState('');
  const validation = validateSelectedPlantImage(asset);
  const message = !validation.valid
    ? validation.error
    : Math.min(asset.width || Infinity, asset.height || Infinity) < 224
      ? 'Use a photo at least 224 pixels on each side.'
      : crop === 'Other'
        ? 'This crop is not supported yet.'
        : error;
  async function run() {
    if (busy || !checked || !validation.valid || crop === 'Other') return;
    setBusy(true);
    setError('');
    try {
      const report = await cropDoctorService.analyzePlantImage({
        imageAsset: asset,
        plantType: crop || null,
        affectedPart: 'Leaf',
        b0Test: true,
      });
      navigation.replace(ROUTES.CROP_DOCTOR_RESULT, {
        report,
        localImageUri: asset.uri,
        retryAsset: asset,
      });
    } catch (e) {
      setError(
        extractApiError(
          e,
          'Could not run the test. Check the server and retry.',
        ),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <View style={s.box}>
      <Text style={s.title}>Check one leaf</Text>
      <Text style={s.body}>
        Centre the whole leaf on a plain surface. Use daylight and keep the
        edges in focus.
      </Text>
      {asset?.uri && (
        <Image
          source={{ uri: asset.uri }}
          style={s.photo}
          resizeMode="contain"
        />
      )}
      <View style={s.row}>
        <Action
          wide
          label="Camera"
          icon={Camera}
          onPress={retake}
          disabled={busy}
        />
        <Action
          wide
          label="Gallery"
          icon={Gallery}
          onPress={gallery}
          disabled={busy}
        />
      </View>
      <Text style={s.label}>Which crop is it?</Text>
      <Action
        label={crop || 'Suggest a crop'}
        icon={open ? ChevronUp : ChevronDown}
        disabled={busy}
        onPress={() => setOpen(!open)}
      />
      {open && (
        <View style={s.row}>
          {['', ...crops, 'Other'].map((c) => (
            <Action
              key={c}
              label={c || 'Suggest a crop'}
              active={crop === c}
              disabled={busy}
              onPress={() => {
                setCrop(c);
                setOpen(false);
                setError('');
              }}
            />
          ))}
        </View>
      )}
      <Text style={s.body}>
        {crop
          ? 'A different model suggestion will be flagged for review.'
          : 'The model will suggest a crop. Confirm it before interpreting the result.'}
      </Text>
      <Pressable
        disabled={busy}
        accessibilityRole="checkbox"
        accessibilityState={{ checked }}
        style={[s.row, { minHeight: 44 }]}
        onPress={() => setChecked(!checked)}
      >
        <View
          style={{
            borderColor: green,
            borderWidth: 1,
            borderRadius: 6,
            padding: 2,
            backgroundColor: checked ? green : 'white',
          }}
        >
          <Check size={16} color="white" />
        </View>
        <Text style={[s.label, { flex: 1 }]}>
          This photo shows one real leaf
        </Text>
      </Pressable>
      {!!message && (
        <View style={s.row} accessibilityLiveRegion="polite">
          <AlertCircle size={18} color="#814008" />
          <Text style={s.warning}>{message}</Text>
        </View>
      )}
      {busy ? (
        <ActivityIndicator color={green} />
      ) : (
        <Action
          label={crop ? 'Run test' : 'Suggest crop'}
          active
          onPress={run}
          disabled={
            !checked ||
            !validation.valid ||
            crop === 'Other' ||
            Boolean(message && !error)
          }
        />
      )}
      <Text style={s.body}>
        EfficientNetB0 · Test only. Photos and results enter your scan history.
        Non-leaf photos can fool the model.
      </Text>
    </View>
  );
}

export function TestResult({ report: r, navigation, asset }) {
  const [open, setOpen] = useState(false);
  const suggested = r.analysis_method?.includes('suggested crop');
  const review = r.condition_code === 'unknown_condition';
  return (
    <View style={s.box}>
      <View style={s.row}>
        <FlaskConical color={green} size={18} />
        <Text style={s.label}>
          B0 TEST · {suggested ? 'Suggested' : 'Selected'} crop
        </Text>
      </View>
      <Text style={s.title}>
        {r.plant_type} · {r.condition_name}
      </Text>
      <Text style={s.body}>{r.recommended_next_steps?.[0]}</Text>
      {asset && __DEV__ && (
        <Action
          icon={Pencil}
          label={suggested ? 'Confirm or change crop' : 'Change crop'}
          onPress={() =>
            navigation.replace(ROUTES.CROP_DOCTOR_PREVIEW, {
              imageAsset: asset,
              b0Crop: r.plant_type,
            })
          }
        />
      )}
      {!review && (
        <Text style={s.label}>
          Model score {Number(r.confidence_score).toFixed(1)}%
        </Text>
      )}
      <Action
        label={open ? 'Hide test scores' : 'View top 3 scores'}
        icon={open ? ChevronUp : ChevronDown}
        onPress={() => setOpen(!open)}
      />
      {open && (
        <>
          <Text style={s.body}>
            Raw model scores across all crops. Even a high score can be wrong.
          </Text>
          {r.alternative_conditions?.map((item, i) => (
            <View
              style={[
                s.row,
                { borderTopWidth: 1, borderColor: mint, paddingTop: 8 },
              ]}
              key={item.name}
            >
              <Text style={[s.body, { flex: 1 }]}>
                {i + 1}. {item.name}
              </Text>
              <Text style={s.label}>{item.note}</Text>
            </View>
          ))}
          <Text style={s.body}>{r.model_version}</Text>
        </>
      )}
      <Text style={s.body}>{r.disclaimer}</Text>
      <Action
        label="New photo"
        icon={Camera}
        onPress={() => navigation.navigate(ROUTES.CROP_DOCTOR_HOME)}
      />
    </View>
  );
}
