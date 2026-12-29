// AeroGreen FarmerDesk v1
// AeroGreen Doctor4 integration
import {Menu as FarmerDeskMenu} from 'lucide-react-native';
import {colors} from '../../theme';
import React from 'react';
import {
  View,
  Text,
  Image,
  TextInput,
  Pressable,
  ScrollView,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft, Leaf, MapPin, ChevronRight, Bookmark } from 'lucide-react-native';

export const green = colors.primary,
  blue = colors.deepPine,
  muted = '#506456';
export const photo = (data) => ({ uri: 'data:image/jpeg;base64,' + data });
export const price = (n) => 'Rs. ' + Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 });
export function Page({ menu = false,  title, navigation, children, farmer = false }) {
  return (
    <SafeAreaView edges={menu ? ['top','left','right'] : undefined} style={[{ flex: 1, backgroundColor: colors.background }, {backgroundColor:'#004D37'}]}>
      <View style={[[s.row, { padding: 14, backgroundColor:"#104B36" }], {backgroundColor:'#004D37'}]}>
        <Tap accessibilityLabel={menu ? 'Open menu' : "Go back"} style={[[s.icon,{backgroundColor:'rgba(255,255,255,0.16)'}], {backgroundColor:'rgba(255,255,255,0.16)'}]} onPress={menu ? () => navigation.getParent()?.openDrawer() : (() => navigation.goBack())}>
          {menu ? <FarmerDeskMenu color='white' size={22}/> : <ArrowLeft color='white' size={22}/>}
        </Tap>
        <View style={s.flex}>
          <Text style={[[s.tag,{color:'white'}], {color:'white'}]}>AEROGREEN / SMART MARKET</Text>
          <Text style={[[s.heading,{color:'white'}], {color:'white'}]}>{title}</Text>
        </View>
      </View>
      <KeyboardAvoidingView style={[s.flex, {backgroundColor:'#F5F8F5'}]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[{ paddingHorizontal: 16, paddingBottom: 42, gap: 14 }, {paddingTop:16}]}
        >
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
export function Tap({ style, ...props }) {
  return (
    <Pressable
      accessibilityRole="button"
      {...props}
      style={({ pressed }) => [style, { opacity: props.disabled ? 0.45 : pressed ? 0.73 : 1 }]}
    />
  );
}
export function Btn({ label, onPress, tone = green, outline = false, disabled = false, style }) {
  return (
    <Tap
      disabled={disabled}
      onPress={onPress}
      style={[s.button, { borderColor: tone, backgroundColor: outline ? 'white' : tone }, style]}
    >
      <Text style={{ fontWeight: '700', color: outline ? tone : 'white', textAlign: 'center' }}>
        {label}
      </Text>
    </Tap>
  );
}
export function Input({ label, style, ...props }) {
  return (
    <View style={[{ gap: 6 }, style]}>
      <Text style={s.label}>{label}</Text>
      <TextInput
        placeholderTextColor="#647478"
        accessibilityLabel={label}
        style={[s.input, props.multiline && { minHeight: 88, textAlignVertical: 'top' }]}
        {...props}
      />
    </View>
  );
}
export function State({ error, retry, loading }) {
  if (error)
    return (
      <View style={s.card}>
        <Text style={s.text}>{error}</Text>
        <Btn label="Try again" outline onPress={retry} />
      </View>
    );
  return loading ? <ActivityIndicator size="large" color={green} /> : null;
}
export function ListingCard({ item, onPress }) {
  return (
    <Tap style={[s.card, s.row]} onPress={onPress}>
      {item.thumbnail ? (
        <Image source={photo(item.thumbnail)} style={s.thumb} />
      ) : (
        <View style={s.thumb}>
          <Leaf color={green} size={28} />
        </View>
      )}
      <View style={[s.flex, { gap: 5 }]}>
        <Text style={s.title}>
          {item.crop} {item.status === 'sold' ? ' · SOLD' : ''}
        </Text>
        <Text style={s.label}>
          {price(item.price_kg)}/kg · {Number(item.quantity_kg)} kg
        </Text>
        <View style={[s.row, { gap: 4 }]}>
          <MapPin size={14} color={muted} />
          <Text style={[s.text, s.flex]}>
            {item.area}
            {item.distance_km != null ? ' · ~' + item.distance_km + ' km' : ''}
          </Text>
        </View>
      </View>
      {item.saved ? (
        <Bookmark size={18} fill={blue} color={blue} />
      ) : (
        <ChevronRight size={18} color={muted} />
      )}
    </Tap>
  );
}
export const s = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  card: {
    padding: 15,
    gap: 12,
    borderRadius: 18,
    backgroundColor: 'white',
    borderColor: '#DEE8E7',
    borderWidth: 1,
  },
  icon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'white',
    alignItems: 'center',
    justifyContent: 'center',
  },
  button: {
    paddingVertical: 12,
    paddingHorizontal: 13,
    minHeight: 46,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heading: { fontSize: 23, fontWeight: '800', color: '#163336', letterSpacing: -0.5 },
  title: { fontSize: 17, fontWeight: '700', color: '#183636' },
  tag: { fontSize: 10, fontWeight: '800', letterSpacing: 1.4, color: green, marginBottom: 3 },
  label: { fontSize: 14, fontWeight: '600', color: '#214246' },
  text: { fontSize: 14, lineHeight: 20, color: muted },
  input: {
    borderColor: '#CFDCDE',
    borderWidth: 1,
    borderRadius: 12,
    minHeight: 46,
    backgroundColor: colors.background,
    paddingHorizontal: 12,
    color: '#132F34',
  },
  thumb: {
    width: 74,
    height: 82,
    borderRadius: 14,
    backgroundColor: colors.softGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
