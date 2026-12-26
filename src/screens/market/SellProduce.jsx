import {feedback} from '../../utils/feedback';
import React, { useEffect, useState, useRef } from 'react';
import { Image, Switch, Text, View } from 'react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import { useLocation } from '../../hooks/useLocation';
import { fieldService } from '../../services/fieldService';
import { market } from '../../services/marketService';
import { extractApiError } from '../../utils/formatters';
import { Btn, Input, Page, State, s, photo, price } from './UI';

const blank = {
  crop_id: '',
  quantity_kg: '',
  price_kg: '',
  quality: '',
  description: '',
  harvest: '',
  area: '',
  delivery: false,
  lat: '',
  lng: '',
  photos: [],
  share_contact: false,
};
export default function SellProduce({ navigation, route }) {
  const id = route.params?.id;
  const [form, set] = useState(blank),
    [crops, load] = useState(null),
    [plots, fields] = useState([]),
    [error, fail] = useState(''),
    [attempt, retry] = useState(0);
  const { loading, fetchCurrentLocation } = useLocation();
  const [busy, lock] = useState(false);
  const publishing = useRef(false);
  const change = (data) => set((old) => ({ ...old, ...data }));
  useEffect(() => {
    let active = true;
    fail('');
    Promise.all([
      fieldService.listCrops(),
      fieldService.listFields().catch(() => []),
      id ? market.detail(id, true) : null,
    ])
      .then(([items, land, existing]) => {
        if (!active) return;
        if (existing) {
          const next = { ...blank };
          Object.keys(blank).forEach((k) => {
            next[k] = existing[k] ?? blank[k];
          });
          next.lat = String(next.lat);
          next.lng = String(next.lng);
          set(next);
        }
        fields(land.filter((p) => p.latest_boundary));
        load(items);
      })
      .catch((e) => {
        if (active) fail(extractApiError(e));
      });
    return () => {
      active = false;
    };
  }, [id, attempt]);
  function input(key, label, extra = {}) {
    return (
      <Input label={label} value={form[key]} onChangeText={(v) => change({ [key]: v })} {...extra} />
    );
  }
  function toggle(key, label) {
    return (
      <View style={s.row}>
        <Text style={[s.text, s.flex]}>{label}</Text>
        <Switch
          accessibilityLabel={label}
          value={form[key]}
          onValueChange={(v) => change({ [key]: v })}
        />
      </View>
    );
  }
  async function choose() {
    try {
      const result = await launchImageLibrary({
        mediaType: 'photo',
        includeBase64: true,
        maxWidth: 1000,
        maxHeight: 1000,
        quality: 0.75,
        selectionLimit: 1,
        assetRepresentationMode: 'compatible',
      });
      if (result.didCancel) return;
      const data = result.assets?.[0]?.base64;
      if (!data || data.length > 1400000) return feedback.warning('Choose a smaller JPEG or PNG image.');
      change({ photos: [...form.photos, data] });
    } catch {
      feedback.error('Could not open photos. Check permissions.');
    }
  }
  async function gps() {
    const point = await fetchCurrentLocation();
    if (!point)
      return feedback.warning('No GPS location', 'Use a saved field or enter coordinates manually.');
    change({ lat: String(point.latitude), lng: String(point.longitude) });
  }
  async function submit() {
    if (publishing.current) return;
    if (!form.crop_id || form.area.trim().length < 2)
      return feedback.warning('Choose a crop and enter a pickup area.');
    if (
      ![form.quantity_kg, form.price_kg].every(
        (x) => /^\d+(\.\d{1,2})?$/.test(x.trim()) && Number(x) > 0,
      )
    )
      return feedback.warning('Enter positive quantity and price with up to two decimal places.');
    if (
      !form.lat.trim() ||
      !form.lng.trim() ||
      !(Math.abs(Number(form.lat)) <= 90 && Math.abs(Number(form.lng)) <= 180)
    )
      return feedback.warning('Choose a valid pickup location.');
    if (form.harvest && !/^\d{4}-\d{2}-\d{2}$/.test(form.harvest))
      return feedback.warning('Enter harvest date as YYYY-MM-DD.');
    if (!form.share_contact) return feedback.warning('Confirm contact sharing before publishing.');
    publishing.current = true;
    lock(true);
    try {
      await market.publish(id, {
        ...form,
        lat: Number(form.lat),
        lng: Number(form.lng),
        harvest: form.harvest || null,
      });
      feedback.success(id ? 'Listing updated' : 'Listing published', 'Your offer is visible to buyers.');
      navigation.goBack();
    } catch (e) {
      feedback.error('Could not confirm save', extractApiError(e) + ' Check My listings before retrying.');
    } finally {
      publishing.current = false;
      lock(false);
    }
  }
  return (
    <Page farmer navigation={navigation} title={id ? 'Edit listing' : 'Sell my crop'}>
      <State error={error} loading={!crops} retry={() => retry((n) => n + 1)} />
      {crops && (
        <>
          <View style={s.card}>
            <Text style={s.tag}>01 / PRODUCE</Text>
            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
              {crops.map((c) => (
                <Btn
                  key={c.id}
                  label={c.name_en}
                  outline={c.id !== form.crop_id}
                  onPress={() => change({ crop_id: c.id })}
                />
              ))}
            </View>
            <View style={s.row}>
              {input('quantity_kg', 'Quantity (kg)', { keyboardType: 'decimal-pad', style: s.flex })}
              {input('price_kg', 'Price (Rs./kg)', { keyboardType: 'decimal-pad', style: s.flex })}
            </View>
            <Text style={s.title}>
              Full lot · {price(Number(form.quantity_kg) * Number(form.price_kg) || 0)}
            </Text>
            {input('quality', 'Quality (optional)', { maxLength: 60, placeholder: 'Grade or variety' })}
            {input('harvest', 'Harvest date (optional)', { maxLength: 10, placeholder: 'YYYY-MM-DD' })}
            {input('description', 'Description (optional)', {
              multiline: true,
              maxLength: 800,
              placeholder: 'Packaging, availability and pickup details',
            })}
            {toggle('delivery', 'Delivery available')}
          </View>
          <View style={s.card}>
            <Text style={s.tag}>02 / PHOTOS</Text>
            <Text style={s.text}>Add up to three photos. The first is the cover.</Text>
            {form.photos.map((img, i) => (
              <View key={i} style={s.row}>
                <Image style={s.thumb} source={photo(img)} />
                <Btn
                  label="Remove photo"
                  outline
                  onPress={() => change({ photos: form.photos.filter((_, n) => n !== i) })}
                />
              </View>
            ))}
            {form.photos.length < 3 && <Btn label="+  Add photo" outline onPress={choose} />}
          </View>
          <View style={s.card}>
            <Text style={s.tag}>03 / PICKUP AREA</Text>
            <Text style={s.text}>
              Choose a public pickup point. Buyers see the area and a map pin rounded to two decimals.
              Avoid home addresses.
            </Text>
            <Btn
              label={loading ? 'Locating…' : 'Use current GPS'}
              disabled={loading}
              outline
              onPress={gps}
            />
            {!!plots.length && <Text style={s.label}>Or use a saved field</Text>}
            {plots.map((p) => (
              <Btn
                key={p.id}
                outline
                label={p.name}
                onPress={() =>
                  change({
                    lat: String(p.latest_boundary.centroid_lat),
                    lng: String(p.latest_boundary.centroid_lng),
                    area: p.district || form.area,
                  })
                }
              />
            ))}
            <View style={s.row}>
              {input('lat', 'Latitude', { style: s.flex, placeholder: '31.41' })}
              {input('lng', 'Longitude', { style: s.flex, placeholder: '73.10' })}
            </View>
            {input('area', 'City / pickup area', { placeholder: 'Faisalabad', maxLength: 100 })}
            {toggle(
              'share_contact',
              'Share my name, approximate pickup area and account phone with signed-in buyers for this offer.',
            )}
          </View>
          <Btn
            label={busy ? 'Saving…' : id ? 'Save changes' : 'Publish listing'}
            disabled={busy || loading}
            onPress={submit}
          />
        </>
      )}
    </Page>
  );
}
