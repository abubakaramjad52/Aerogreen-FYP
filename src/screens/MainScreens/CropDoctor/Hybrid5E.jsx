import React, { useRef, useState } from "react";
import {
  View,
  Text,
  Image,
  Pressable,
  ActivityIndicator,
  StyleSheet,
} from "react-native";
import {
  Leaf,
  Camera,
  Image as Gallery,
  Check,
  ChevronDown,
  ChevronUp,
  FlaskConical,
  AlertCircle,
} from "lucide-react-native";
import { cropDoctorService } from "../../../services/cropDoctorService";
import { validateSelectedPlantImage } from "../../../utils/imageValidation";
import { extractApiError } from "../../../utils/formatters";
import { ROUTES } from "../../../constants/routes";
const pine = "#005139",
  muted = "#476258",
  mint = "#E6F5E9";
const s = StyleSheet.create({
  card: {
    backgroundColor: "white",
    borderRadius: 20,
    padding: 16,
    gap: 14,
    borderWidth: 1,
    borderColor: "#DBE9DE",
    marginBottom: 14,
  },
  title: { fontWeight: "800", fontSize: 21, color: "#11372B" },
  row: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
  label: { fontSize: 14, fontWeight: "700", color: pine, flexShrink: 1 },
  text: { fontSize: 14, color: muted, lineHeight: 21 },
  hint: { borderRadius: 14, backgroundColor: mint, padding: 12, gap: 6 },
  btn: {
    minHeight: 46,
    paddingVertical: 9,
    paddingHorizontal: 11,
    flexGrow: 1,
    flexDirection: "row",
    borderRadius: 14,
    gap: 6,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: mint,
  },
});
function Button({ onPress, icon: Icon, label, strong, disabled, selected }) {
  const color = strong ? "white" : pine;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.btn,
        strong && { backgroundColor: pine },
        { opacity: disabled ? 0.45 : pressed ? 0.72 : 1 },
      ]}
    >
      {Icon && <Icon color={color} size={17} />}
      <Text style={[s.label, { color }]}>{label}</Text>
    </Pressable>
  );
}
function Tag() {
  return (
    <View style={s.row}>
      <FlaskConical color={pine} size={17} />
      <Text style={s.label}>HYBRID · TEST ONLY</Text>
    </View>
  );
}
export function HybridPreview({
  asset,
  navigation,
  busy,
  setBusy,
  retake,
  gallery,
}) {
  const [crop, choose] = useState(""),
    [checked, set] = useState(false),
    [issue, error] = useState("");
  const lock = useRef(false);
  const validation = validateSelectedPlantImage(asset);
  const problem = !validation.valid
    ? validation.error
    : Math.min(asset?.width || Infinity, asset?.height || Infinity) < 224
      ? "Use a larger photo, at least 224 pixels on each side."
      : "";
  async function scan() {
    if (lock.current || !crop || problem || !checked || busy) return;
    lock.current = true;
    setBusy(true);
    error("");
    try {
      const report = await cropDoctorService.analyzePlantImage({
        imageAsset: asset,
        plantType: crop,
        affectedPart: "Leaf",
        hybridTest: true,
      });
      navigation.replace(ROUTES.CROP_DOCTOR_RESULT, {
        report,
        localImageUri: asset.uri,
        retryAsset: asset,
      });
    } catch (e) {
      error(
        extractApiError(
          e,
          "Could not complete the scan. Check the server and retry.",
        ),
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <View style={s.card}>
      <Tag />
      <Text style={s.title}>Choose your crop</Text>
      <Text style={s.text}>
        Only use tomato or potato leaves here. If you are unsure, try B0 test
        first.
      </Text>
      <View style={s.row}>
        {["Tomato", "Potato"].map((c) => (
          <Button
            key={c}
            label={c}
            icon={crop === c ? Check : Leaf}
            selected={crop === c}
            strong={crop === c}
            disabled={busy}
            onPress={() => {
              choose(c);
              set(false);
              error("");
            }}
          />
        ))}
      </View>
      {!!asset?.uri && (
        <Image
          source={{ uri: asset.uri }}
          style={{
            width: "100%",
            height: 184,
            borderRadius: 14,
            backgroundColor: "#F2F8F2",
          }}
          resizeMode="contain"
        />
      )}
      <View style={s.row}>
        <Button label="Retake" icon={Camera} onPress={retake} disabled={busy} />
        <Button
          label="Gallery"
          icon={Gallery}
          onPress={gallery}
          disabled={busy}
        />
      </View>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked }}
        disabled={busy || !crop}
        onPress={() => set(!checked)}
        style={[s.row, { minHeight: 48 }]}
      >
        <View
          style={{
            borderRadius: 6,
            borderWidth: 1,
            borderColor: pine,
            padding: 2,
            backgroundColor: checked ? pine : "white",
          }}
        >
          <Check size={16} color="white" />
        </View>
        <Text style={[s.label, { flex: 1 }]}>
          This photo shows one whole {crop.toLowerCase()} leaf
        </Text>
      </Pressable>
      {!!(problem || issue) && (
        <View
          style={[s.row, s.hint, { backgroundColor: "#FFF6E5" }]}
          accessibilityLiveRegion="polite"
        >
          <AlertCircle color="#884400" size={18} />
          <Text style={[s.text, { flex: 1, color: "#784008" }]}>
            {problem || issue}
          </Text>
        </View>
      )}
      {busy ? (
        <View style={s.row}>
          <ActivityIndicator color={pine} />
          <Text style={s.label}>Checking your leaf…</Text>
        </View>
      ) : (
        <Button
          label="Check leaf"
          strong
          icon={Leaf}
          disabled={!crop || !checked || !!problem}
          onPress={scan}
        />
      )}
      <Text style={s.text}>
        Completed scans enter your history. Results are experimental. Other
        conditions can look similar.
      </Text>
    </View>
  );
}
export function HybridResult({ report: r, navigation }) {
  const [show, toggle] = useState(false);
  const review = r.condition_code === "unknown_condition";
  return (
    <View style={s.card}>
      <Tag />
      <Text style={s.title}>
        {r.plant_type} · {r.condition_name}
      </Text>
      <View style={s.hint}>
        <Text style={s.label}>
          {review ? "Check the photo and crop" : "Next step"}
        </Text>
        <Text style={s.text}>{r.recommended_next_steps?.[0]}</Text>
      </View>
      {!review && r.confidence_score != null && (
        <Text style={s.label}>
          Model score · {Number(r.confidence_score).toFixed(1)}%
        </Text>
      )}
      <Text style={s.text}>{r.disclaimer}</Text>
      <Button
        label={show ? "Hide test details" : "Test details"}
        icon={show ? ChevronUp : ChevronDown}
        onPress={() => toggle(!show)}
      />
      {show && (
        <View style={s.hint}>
          <Text style={s.label}>{r.analysis_method}</Text>
          <Text style={s.text}>
            Scores only compare options for your selected crop. Even a high
            score can be wrong.
          </Text>
          {r.alternative_conditions?.map((a) => (
            <View key={a.name} style={s.row}>
              <Text style={[s.text, { flex: 1 }]}>{a.name}</Text>
              <Text style={s.label}>{a.note}</Text>
            </View>
          ))}
        </View>
      )}
      <Button
        label="New photo"
        strong
        icon={Camera}
        onPress={() => navigation.navigate(ROUTES.CROP_DOCTOR_HOME)}
      />
    </View>
  );
}
