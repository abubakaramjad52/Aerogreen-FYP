import React from "react";
import { Pressable, View, Text } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Plus, Minus } from "lucide-react-native";
import { useAuth } from "../../hooks/useAuth";
export function useChoices() {
  const { user } = useAuth(),
    key = user?.id ? "ag:kitchen:1:" + user.id : null;
  const [record, set] = React.useState(null),
    [info, notify] = React.useState(""),
    pending = React.useRef(false);
  React.useEffect(() => {
    let active = true;
    set(null);
    notify("");
    if (key)
      AsyncStorage.getItem(key)
        .then((raw) => {
          const items = JSON.parse(raw || "{}");
          if (
            !items ||
            typeof items !== "object" ||
            Array.isArray(items) ||
            Object.values(items).some(
              (x) => !Number.isInteger(x) || x < 1 || x > 999,
            )
          )
            throw Error();
          if (active) set({ key, items });
        })
        .catch(() => {
          if (active)
            notify("Could not read your list. Reopen Kitchen Gardening.");
        });
    return () => {
      active = false;
    };
  }, [key]);
  const ready = record?.key === key && !!key,
    items = ready ? record.items : {};
  async function adjust(id, delta) {
    if (!ready || pending.current) return;
    const next = { ...items },
      n = (items[id] || 0) + delta;
    if (n < 0 || n > 999) return;
    if (n) next[id] = n;
    else delete next[id];
    pending.current = true;
    try {
      await AsyncStorage.setItem(key, JSON.stringify(next));
      set({ key, items: next });
      notify("");
    } catch {
      notify("Could not save changes. Please retry.");
    } finally {
      pending.current = false;
    }
  }
  return { ready, info, items, adjust };
}
export function Quantity({ choices, plant }) {
  const n = choices.items[plant.id] || 0;
  function control(Icon, delta, label) {
    const disabled = !choices.ready || (delta === 1 ? n === 999 : !n);
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label + " " + plant.name}
        disabled={disabled}
        onPress={(e) => {
          e.stopPropagation();
          choices.adjust(plant.id, delta);
        }}
        style={{
          width: 44,
          height: 44,
          alignItems: "center",
          justifyContent: "center",
          opacity: disabled ? 0.4 : 1,
        }}
      >
        <Icon size={17} color="#104B36" />
      </Pressable>
    );
  }
  return (
    <View
      style={{
        backgroundColor: "#E8F6E9",
        flexDirection: "row",
        alignItems: "center",
        borderRadius: 18,
      }}
    >
      {n > 0 && control(Minus, -1, "Remove one")}
      {n > 0 && (
        <Text style={{ color: "#104B36", fontWeight: "700" }}>{n}</Text>
      )}
      {control(Plus, 1, "Add one")}
    </View>
  );
}
