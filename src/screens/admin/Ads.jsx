import React from 'react';
import { View, Text, Image, ScrollView } from 'react-native';
import { Page, Button, s, ask, useAction, useData, useList, send, Tap } from './Common';
import { market } from '../../services/marketService';
const photo = (b) => ({ uri: 'data:image/jpeg;base64,' + b });

export function Ads({ navigation: nav }) {
  const { feed, controls, pager } = useList('listings');
  return (
    <Page title="Marketplace" nav={nav} feed={feed}>
      {controls({
        all: 'All',
        active: 'Active',
        reported: 'Reported',
        removed: 'Removed',
        sold: 'Sold',
      })}
      {feed.data?.items.map((row) => (
        <Tap
          key={row.id}
          style={[s.card, s.row]}
          onPress={() => nav.navigate('StaffAd', { row: { ...row, thumbnail: undefined } })}
        >
          {row.thumbnail && (
            <Image style={{ width: 72, height: 92, borderRadius: 13 }} source={photo(row.thumbnail)} />
          )}
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={s.tag}>
              {row.status.toUpperCase()}
              {!row.active ? ' · SELLER INACTIVE' : ''}
            </Text>
            <Text style={s.title}>
              {row.crop} · {Number(row.kg)} kg
            </Text>
            <Text style={s.body}>
              {row.seller} · {row.area}
            </Text>
            <Text style={s.label}>
              Rs. {Number(row.price)}/kg · {row.reports} reports
            </Text>
          </View>
        </Tap>
      ))}
      {pager}
    </Page>
  );
}
export function Ad({ navigation: nav, route }) {
  const { row } = route.params,
    feed = useData('listings/' + row.id),
    data = feed.data,
    { run, saving } = useAction();
  const remove = row.status === 'active';
  const label = remove ? 'Remove listing' : 'Restore listing';
  return (
    <Page title="Review listing" back nav={nav} feed={feed}>
      <View style={s.card}>
        <Text style={s.tag}>
          {row.status.toUpperCase()} / {row.area}
        </Text>
        <Text style={s.heading}>{row.crop}</Text>
        <Text style={s.label}>
          {row.seller} · {row.kg} kg · Rs. {row.price}/kg
        </Text>
        {data && (
          <>
            {!!data.photos.length && (
              <ScrollView horizontal>
                {data.photos.map((p, i) => (
                  <Image
                    key={i}
                    source={photo(p)}
                    style={{ width: 245, height: 175, borderRadius: 12, marginRight: 8 }}
                  />
                ))}
              </ScrollView>
            )}
            <Text style={s.body}>
              {data.description || 'No description'}
              {'\n'}
              {data.quality} · {data.delivery ? 'Delivery available' : 'Pickup only'}
            </Text>
            {row.status !== 'sold' && (
              <Button
                label={label}
                danger={remove}
                disabled={saving}
                onPress={() =>
                  ask(
                    label,
                    'The seller will be notified.',
                    () =>
                      run(
                        () => send('listings/' + row.id + '/' + (remove ? 'remove' : 'restore')),
                        'Listing updated',
                        () => nav.goBack(),
                      ),
                    remove,
                  )
                }
              />
            )}
          </>
        )}
      </View>
      {data?.reports.map((r) => (
        <View key={r.buyer_id} style={s.card}>
          <Text style={s.tag}>BUYER REPORT</Text>
          <Text style={s.body}>{r.reason}</Text>
          <Button
            light
            label="Dismiss report"
            disabled={saving}
            onPress={() =>
              ask('Dismiss report', 'This keeps the current listing status.', () =>
                run(() => market.dismiss(row.id, r.buyer_id), 'Report dismissed', feed.reload),
              )
            }
          />
        </View>
      ))}
    </Page>
  );
}
