import React, { useState, useEffect, useContext, useRef } from "react";
import { AppState, Pressable, Text, View, Switch } from "react-native";
import { useIsFocused } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import api from "../services/apiClient";
import { useLocation } from "../hooks/useLocation";
const Desk = React.createContext(null);
const green = "#004D37",
  row = { flexDirection: "row", alignItems: "center", gap: 8 },
  title = { fontWeight: "700", color: green },
  panel = { backgroundColor: "#EFF8F1", padding: 14, borderRadius: 16, gap: 9 },
  body = { color: "#374F43", lineHeight: 20 };
function Action({ label, onPress }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={{
        alignItems: "center",
        justifyContent: "center",
        minHeight: 44,
        backgroundColor: "#DAF0DF",
        borderRadius: 13,
        paddingHorizontal: 12,
      }}
    >
      <Text style={title}>{label}</Text>
    </Pressable>
  );
}
function section(state) {
  let name = "";
  while (state?.routes) {
    const route = state.routes[state.index ?? 0];
    name = route?.name || "";
    state = route?.state;
  }
  for (const [pattern, value] of [
    [/Weather/, "Weather"],
    [/Market|Produce|BuyerCatalog|Listing/, "Market"],
    [/Doctor|Scan|Care/, "Doctor"],
    [/Garden|Kitchen|Plant|Watering|Layout|Growth/, "Gardens"],
    [/Field|Season/, "Fields"],
    [/Task/, "Tasks"],
    [/Map|Suitability/, "Map"],
    [/Profile|Account/, "Account"],
    [/Home/, "Home"],
  ])
    if (pattern.test(name)) return value;
  return "Other";
}
const cancel = (id) => api.delete("/support/share/" + id).catch(() => {});
export function DeskProvider({ children }) {
  const bottom = useSafeAreaInsets().bottom;
  const { fetchCurrentLocation } = useLocation();
  const active = useRef(null),
    current = useRef("Account"),
    [mode, setMode] = useState(""),
    [error, warn] = useState("");
  function stop(message = "") {
    const job = active.current;
    active.current = null;
    if (job) {
      clearInterval(job.timer);
      clearTimeout(job.end);
      if (job.id) cancel(job.id);
    }
    setMode("");
    warn(message);
  }
  useEffect(() => {
    const listener = AppState.addEventListener("change", (s) => {
      if (s !== "active" && active.current) stop();
    });
    return () => {
      listener.remove();
      stop();
    };
  }, []);
  async function start(gps) {
    if (active.current || AppState.currentState !== "active") return;
    const job = {};
    current.current = "Account";
    active.current = job;
    warn("");
    setMode(gps ? "Section + area" : "Section only");
    job.end = setTimeout(() => stop(), 300000);
    const ok = () =>
      job === active.current && AppState.currentState === "active";
    async function tick() {
      if (!ok() || job.busy) return;
      job.busy = true;
      try {
        const pos = gps ? await fetchCurrentLocation(true) : null;
        if (!ok()) return;
        if (
          gps &&
          (!Number.isFinite(pos?.latitude) ||
            !Number.isFinite(pos?.longitude) ||
            !Number.isFinite(pos?.timestamp) ||
            Math.abs(Date.now() - pos.timestamp) > 30000 ||
            !Number.isFinite(pos.accuracy) ||
            pos.accuracy > 1500)
        ) {
          stop("No reliable GPS fix. Try sharing the section only.");
          return;
        }
        if (!job.id) {
          job.id = (
            await api.post(
              "/support/start",
              { location: gps },
              { timeout: 6000 },
            )
          ).data.id;
          if (!ok()) {
            cancel(job.id);
            return;
          }
        }
        await api.put(
          "/support/share/" + job.id,
          {
            section: current.current,
            ...(gps
              ? {
                  lat: Math.round(pos.latitude * 100),
                  lon: Math.round(pos.longitude * 100),
                }
              : {}),
          },
          { timeout: 6000 },
        );
      } catch {
        if (ok())
          stop(
            "Sharing unavailable. Check your connection and retry in 40 seconds.",
          );
      } finally {
        job.busy = false;
      }
    }
    job.timer = setInterval(tick, 15000);
    tick();
  }
  return (
    <Desk.Provider value={{ start, stop, mode, error }}>
      <View style={{ flex: 1 }}>
        <View style={{ flex: 1 }}>
          {children((state) => {
            if (active.current) current.current = section(state);
          })}
        </View>
        {!!mode && (
          <View
            style={[
              row,
              {
                backgroundColor: green,
                padding: 8,
                paddingBottom: Math.max(8, bottom),
              },
            ]}
          >
            <Text style={{ color: "white", flex: 1 }}>
              Admin sharing · {mode}
            </Text>
            <Action label="Stop" onPress={() => stop()} />
          </View>
        )}
      </View>
    </Desk.Provider>
  );
}
export function ShareOptions() {
  const [gps, set] = useState(false),
    [open, toggle] = useState(false),
    { mode, start, stop, error } = useContext(Desk);
  return (
    <View style={panel}>
      <Action
        label={
          mode
            ? "Stop admin sharing"
            : open
              ? "Close sharing options"
              : "Share with admin"
        }
        onPress={() => (mode ? stop() : toggle(!open))}
      />
      {open && !mode && (
        <>
          <Text style={body}>
            Admins can see your current app section for up to 5 minutes.
            Optional GPS shares your approximate area (0.01° grid). No photos,
            messages or typed text. Leaving the app stops updates. The last
            update may remain visible for 40 seconds.
          </Text>
          <View style={row}>
            <Text style={[title, { flex: 1 }]}>Include approximate area</Text>
            <Switch
              accessibilityLabel="Include approximate area"
              value={gps}
              onValueChange={set}
            />
          </View>
          <Action
            label={gps ? "Share section and area" : "Share section only"}
            onPress={() => {
              start(gps);
              set(false);
            }}
          />
        </>
      )}
      {!!error && <Text style={body}>{error}</Text>}
    </View>
  );
}
export function Review({ uid }) {
  const [open, toggle] = useState(false),
    [data, set] = useState(null),
    [counts, stats] = useState(null),
    focus = useIsFocused();
  useEffect(() => {
    if (!focus || !open) return;
    let valid = true,
      busy = false,
      expiry;
    api
      .get("/support/review/" + uid)
      .then((r) => {
        if (valid) stats(r.data);
      })
      .catch(() => {
        if (valid) stats(null);
      });
    async function poll() {
      if (!valid || busy || AppState.currentState !== "active") return;
      busy = true;
      const at = Date.now();
      try {
        const { data: d } = await api.get("/support/live/" + uid, {
          timeout: 5000,
        });
        if (!valid || AppState.currentState !== "active") return;
        clearTimeout(expiry);
        const remaining = d.ttl * 1000 - (Date.now() - at);
        if (d.live && remaining > 0) {
          set({
            ...d,
            stamp: new Date(at - d.age * 1000).toLocaleTimeString(),
          });
          expiry = setTimeout(() => set(null), remaining);
        } else set({ live: false });
      } catch {
        if (valid) set({ failed: true });
      } finally {
        busy = false;
      }
    }
    poll();
    const timer = setInterval(poll, 8000);
    const sub = AppState.addEventListener("change", (s) => {
      if (s !== "active") set(null);
      else poll();
    });
    return () => {
      valid = false;
      clearInterval(timer);
      clearTimeout(expiry);
      sub.remove();
      set(null);
      stats(null);
    };
  }, [focus, open, uid]);
  return (
    <View style={{ gap: 7 }}>
      <Action
        label={open ? "Close review" : "Review activity"}
        onPress={() => toggle(!open)}
      />
      {open && focus && (
        <View style={panel}>
          {counts && (
            <Text style={title}>
              {counts.listings} listings · {counts.reports} reports on listings
            </Text>
          )}
          <Text style={body}>
            {!data
              ? "Checking sharing…"
              : data.failed
                ? "Unable to check sharing"
                : !data.live
                  ? "No active share. Users can start sharing from Profile."
                  : "Shared section · " +
                    data.section +
                    "\nUpdated " +
                    data.stamp +
                    "\n" +
                    (data.lat == null
                      ? "Area not shared"
                      : "Approx. GPS · " +
                        (data.lat / 100).toFixed(2) +
                        ", " +
                        (data.lon / 100).toFixed(2))}
          </Text>
        </View>
      )}
    </View>
  );
}
