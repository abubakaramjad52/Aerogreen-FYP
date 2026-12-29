// AeroGreen FarmerDesk v1
import {feedback} from '../../utils/feedback';
import React, { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { currentRole } from '../../constants/accountTypes';
import { useAuth } from '../../hooks/useAuth';
import { useLocation } from '../../hooks/useLocation';
import { market } from '../../services/marketService';
import { extractApiError } from '../../utils/formatters';
import {SalesBar,Offer} from './SalesBar';
import { Btn, Input, ListingCard, Page, State, s, blue } from './UI';

const empty = {};
function useFeed(path, params = empty) {
  const [result, setResult] = useState(null),
    [error, setError] = useState(''),
    [key, setKey] = useState(0);
  const refresh = () => setKey((n) => n + 1);
  useFocusEffect(
    useCallback(() => {
      let live = true;
      setError('');
      setResult(null);
      market
        .list(path, params)
        .then((data) => {
          if (live) setResult(data);
        })
        .catch((e) => {
          if (live) setError(extractApiError(e, 'Market unavailable.'));
        });
      return () => {
        live = false;
      };
    }, [path, params, key]),
  );
  return { result, error, refresh };
}

export function Latest({ navigation }) {
  const { result, error, refresh } = useFeed('listings');
  return (
    <>
      <State error={error} loading={!result} retry={refresh} />
      {result?.items.length === 0 && (
        <Text style={s.text}>No produce for sale yet. Published offers will appear here.</Text>
      )}
      {result?.items.slice(0, 2).map((item) => (
        <ListingCard
          key={item.id}
          item={item}
          onPress={() => navigation.navigate('ProduceDetails', { id: item.id })}
        />
      ))}
    </>
  );
}

function Filters({ apply }) {
  const [q, query] = useState(''),
    [minimum, min] = useState(''),
    [maximum, max] = useState(''),
    [radius, km] = useState('');
  const { fetchCurrentLocation, loading } = useLocation();
  async function run(near) {
    const p = { q: q.trim() };
    for (const [key, value] of [
      ['min_kg', minimum],
      ['max_price', maximum],
      ['radius_km', near ? radius : ''],
    ]) {
      if (value.trim()) {
        if (!(Number(value) > 0 && Number.isFinite(Number(value))))
          return feedback.warning('Enter positive numbers for filters.');
        p[key] = Number(value);
      }
    }
    if (near) {
      const loc = await fetchCurrentLocation();
      if (!loc) return feedback.warning('GPS unavailable', 'Allow location access or search without GPS.');
      p.lat = Number(loc.latitude.toFixed(3));
      p.lng = Number(loc.longitude.toFixed(3));
    }
    apply(p);
  }
  return (
    <View style={s.card}>
      <Input
        label="Crop or area"
        value={q}
        onChangeText={query}
        maxLength={100}
        placeholder="Wheat, گندم or Faisalabad"
      />
      <View style={s.row}>
        <Input
          style={s.flex}
          label="Min kg"
          value={minimum}
          onChangeText={min}
          keyboardType="decimal-pad"
        />
        <Input
          style={s.flex}
          label="Max Rs./kg"
          value={maximum}
          onChangeText={max}
          keyboardType="decimal-pad"
        />
      </View>
      <Btn label="Search all areas" tone={blue} onPress={() => run(false)} />
      <Input
        label="Nearby radius in km (optional)"
        value={radius}
        onChangeText={km}
        keyboardType="decimal-pad"
        placeholder="e.g. 50"
      />
      <Btn
        label={loading ? 'Locating…' : 'Use GPS · nearest first'}
        disabled={loading}
        outline
        tone={blue}
        onPress={() => run(true)}
      />
    </View>
  );
}

export default function MarketScreen({ navigation, route }) {
  const role = currentRole(useAuth().user);
  const own = role === 'farmer',
    admin = role === 'admin';
  const [params, set] = useState(route.params?.saved ? { saved: true } : empty);
  const { result, error, refresh } = useFeed(own ? 'mine' : admin ? 'reports' : 'listings', params);
  const RowCard=own?Offer:ListingCard;
  const offset = params.offset || 0;
  const move = (n) => set({ ...params, offset: n });
  async function review(item, remove) {
    try {
      if (remove) await market.moderate(item.id);
      else await market.dismiss(item.id, item.reporter);
      feedback.success(remove ? 'Listing removed' : 'Report dismissed');
      move(0);
    } catch (e) {
      feedback.error('Review failed', extractApiError(e));
    }
  }
  return (
    <Page
      farmer={own} menu={route.name==='FarmerMarketTab'}
      title={
        own
          ? 'My listings'
          : admin
            ? 'Reported listings'
            : params.saved
              ? 'Saved offers'
              : 'Find produce'
      }
      navigation={navigation}
    >
      {own ? (
        <SalesBar sell={()=>navigation.navigate('SellProduce')} refresh={refresh} page={1+offset/12}/>
      ) : admin ? (
        <Text style={s.text}>Review buyer reports. Removal hides the entire listing.</Text>
      ) : (
        <>
          <View style={s.row}>
            {[false, true].map((saved) => (
              <Btn
                key={String(saved)}
                style={s.flex}
                label={saved ? 'Saved offers' : 'All offers'}
                tone={blue}
                outline={!!params.saved !== saved}
                onPress={() => set({ saved })}
              />
            ))}
          </View>
          <Filters apply={(p) => set({ ...p, saved: !!params.saved })} />
        </>
      )}
      {!own && <View style={s.row}>
        <Text style={[s.title, s.flex]}>
          {params.lat != null ? 'Nearest first' : 'Latest first'} · {1 + offset / 12}
        </Text>
        <Btn label="Refresh" outline tone={blue} onPress={refresh} />
      </View>}
      <State error={error} retry={refresh} loading={!result} />
      {result?.items.length === 0 && (
        <View style={s.card}>
          <Text style={s.text}>
            {own
              ? 'No listings on this page. Choose Sell my crop to publish.'
              : admin
                ? 'No active reports on this page.'
                : 'No matching offers. Try fewer filters or widen your search.'}
          </Text>
        </View>
      )}
      {result?.items.map((item) =>
        admin ? (
          <View key={item.id + item.reporter} style={s.card}>
            <Text style={s.title}>
              {item.crop} · {item.seller}
            </Text>
            <Text style={s.text}>
              {item.area} · {item.description}
            </Text>
            <Text style={s.label}>Buyer report · {item.reason}</Text>
            <Btn label="Dismiss report" outline onPress={() => review(item, false)} />
            <Btn
              label="Remove listing"
              tone="#A53627"
              onPress={() =>
                feedback.confirm('Remove this listing?', item.crop, [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Remove', style: 'destructive', onPress: () => review(item, true) },
                ])
              }
            />
          </View>
        ) : (
          <RowCard
            key={item.id}
            item={item}
            onPress={() => navigation.navigate('ProduceDetails', { id: item.id })}
          />
        ),
      )}
      <View style={s.row}>
        {offset > 0 && <Btn style={s.flex} label="Previous" outline onPress={() => move(offset - 12)} />}
        {result?.more && <Btn style={s.flex} label="Next" onPress={() => move(offset + 12)} />}
      </View>
    </Page>
  );
}
