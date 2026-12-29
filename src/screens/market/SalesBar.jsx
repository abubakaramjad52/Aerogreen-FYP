import React from "react";
import { Text, View, Image } from "react-native";
import {
  Plus,
  RefreshCw,
  ChevronRight,
  MapPin,
  Leaf,
} from "lucide-react-native";
import { Tap, photo, price } from "./UI";
const green = "#004D37",
  ink = "#113D32",
  grey = "#536D62",
  row = { flexDirection: "row", alignItems: "center", gap: 10 },
  center = { alignItems: "center", justifyContent: "center" },
  button = { ...center, minHeight: 48, borderRadius: 15 },
  box = { backgroundColor: "white", borderColor: "#DDE9E0", borderWidth: 1 };
export function SalesBar({ sell, refresh, page }) {
  return (
    <View style={{ gap: 18 }}>
      <View style={row}>
        <Tap
          onPress={sell}
          style={[
            row,
            button,
            { backgroundColor: green, flex: 1, padding: 10 },
          ]}
        >
          <Plus size={19} color="white" />
          <Text style={{ color: "white", fontSize: 16, fontWeight: "700" }}>
            Sell my crop
          </Text>
        </Tap>
        <Tap
          onPress={refresh}
          accessibilityLabel="Refresh listings"
          style={[button, box, { width: 48 }]}
        >
          <RefreshCw size={19} color={green} />
        </Tap>
      </View>
      <View style={[row, { justifyContent: "space-between" }]}>
        <Text style={{ color: ink, fontSize: 17, fontWeight: "700" }}>
          Your produce
        </Text>
        <Text style={{ color: grey, fontSize: 13 }}>
          Latest first{page > 1 ? " · Page " + page : ""}
        </Text>
      </View>
    </View>
  );
}
export function Offer({ item, onPress }) {
  const live = item.status === "active",
    thumb = {
      height: 68,
      width: 68,
      borderRadius: 14,
      backgroundColor: "#EDF7EE",
    };
  return (
    <Tap
      style={[box, row, { borderRadius: 19, padding: 12 }]}
      onPress={onPress}
    >
      {item.thumbnail ? (
        <Image source={photo(item.thumbnail)} style={thumb} />
      ) : (
        <View style={[thumb, center]}>
          <Leaf size={25} color={green} />
        </View>
      )}
      <View style={{ flex: 1, gap: 5 }}>
        <View style={[row, { flexWrap: "wrap", gap: 6 }]}>
          <Text
            style={{
              fontWeight: "700",
              fontSize: 16,
              color: ink,
              flexShrink: 1,
            }}
          >
            {item.crop}
          </Text>
          {!!item.status && (
            <Text
              style={{
                backgroundColor: live ? "#DEF4DF" : "#EFF1EF",
                color: live ? green : grey,
                fontSize: 11,
                fontWeight: "700",
                paddingHorizontal: 8,
                paddingVertical: 4,
                borderRadius: 10,
              }}
            >
              {item.status.toUpperCase()}
            </Text>
          )}
        </View>
        <Text style={{ color: green, fontWeight: "600" }}>
          {price(item.price_kg)}/kg · {Number(item.quantity_kg)} kg
        </Text>
        <View style={[row, { gap: 4 }]}>
          <MapPin size={14} color={grey} />
          <Text
            numberOfLines={2}
            style={{ flex: 1, color: grey, fontSize: 13 }}
          >
            {item.area}
          </Text>
        </View>
      </View>
      <ChevronRight size={17} color={grey} />
    </Tap>
  );
}
