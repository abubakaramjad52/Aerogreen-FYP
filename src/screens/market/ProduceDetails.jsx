import {feedback} from '../../utils/feedback';
import React, { useState, useCallback } from 'react';
import { Image, Linking, ScrollView, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { currentRole } from '../../constants/accountTypes';
import { useAuth } from '../../hooks/useAuth';
import { market } from '../../services/marketService';
import { extractApiError } from '../../utils/formatters';
import { Page, Btn, Input, State, s, blue, price, photo } from './UI';

export default function ProduceDetails({ navigation, route }) {
  const own = currentRole(useAuth().user) === 'farmer';
  const { id } = route.params;
  const [item, set] = useState(null),
    [busy, lock] = useState(false),
    [error, fail] = useState(''),
    [key, reload] = useState(0);
  const [reason, change] = useState(''),
    [show, report] = useState(false);
  useFocusEffect(
    useCallback(() => {
      let active = true;
      fail('');
      set(null);
      market
        .detail(id, own)
        .then((row) => {
          if (active) set(row);
        })
        .catch((e) => {
          if (active) fail(extractApiError(e));
        });
      return () => {
        active = false;
      };
    }, [id, own, key]),
  );
  async function run(fn) {
    if (busy) return;
    lock(true);
    try {
      await fn();
    } catch (e) {
      if (e.response?.status === 404) {
        set(null);
        fail('Offer no longer available. Go back to refresh.');
      } else feedback.error('Could not complete action', extractApiError(e));
    } finally {
      lock(false);
    }
  }
  function confirm(sold) {
    feedback.confirm(
      sold ? 'Mark as sold?' : 'Delete listing?',
      sold ? 'Buyers will no longer see this offer.' : 'This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: sold ? 'Mark as sold' : 'Delete',
          style: sold ? 'default' : 'destructive',
          onPress: () =>
            run(async () => {
              await (sold ? market.sold(id) : market.remove(id));
              feedback.success(sold ? 'Marked as sold' : 'Listing deleted');
              navigation.goBack();
            }),
        },
      ],
    );
  }
  async function contact(wa) {
    const { phone } = await market.contact(id);
    try {
      await Linking.openURL(wa ? 'https://wa.me/' + phone.replace(/\D/g, '') : 'tel:' + phone);
    } catch {
      feedback.info('Seller phone', phone);
    }
  }
  return (
    <Page farmer={own} navigation={navigation} title="Offer details">
      <State error={error} retry={() => reload((n) => n + 1)} loading={!item} />
      {item && (
        <>
          {!!item.photos.length && (
            <ScrollView horizontal showsHorizontalScrollIndicator contentContainerStyle={{ gap: 10 }}>
              {item.photos.map((data, i) => (
                <Image
                  key={i}
                  source={photo(data)}
                  style={{ width: 272, height: 212, borderRadius: 18 }}
                />
              ))}
            </ScrollView>
          )}
          <View style={s.card}>
            <Text style={s.tag}>
              {item.status.toUpperCase()} / {item.area}
            </Text>
            <Text style={s.heading}>
              {item.crop} {item.urdu}
            </Text>
            <Text style={s.title}>
              {price(item.price_kg)}/kg · {Number(item.quantity_kg)} kg
            </Text>
            <Text style={s.label}>
              Full lot · {price(Number(item.price_kg) * Number(item.quantity_kg))}
            </Text>
            <Text style={s.text}>Seller · {item.seller}</Text>
            {!!item.quality && <Text style={s.text}>Quality · {item.quality}</Text>}
            {!!item.harvest && <Text style={s.text}>Harvest · {item.harvest}</Text>}
            <Text style={s.text}>{item.delivery ? 'Delivery offered' : 'Pickup only'}</Text>
            {!!item.description && <Text style={s.text}>{item.description}</Text>}
            <Btn
              label="View approximate pickup area"
              outline
              tone={blue}
              onPress={() =>
                run(() =>
                  Linking.openURL(
                    'https://www.google.com/maps/search/?api=1&query=' + item.lat + ',' + item.lng,
                  ),
                )
              }
            />
          </View>
          {own ? (
            <>
              {item.status === 'active' && (
                <>
                  <Btn label="Edit listing" onPress={() => navigation.navigate('SellProduce', { id })} />
                  <Btn label="Mark as sold" outline disabled={busy} onPress={() => confirm(true)} />
                </>
              )}
              <Btn
                label="Delete listing"
                outline
                tone="#A53627"
                disabled={busy}
                onPress={() => confirm(false)}
              />
            </>
          ) : (
            <>
              <Btn
                label={item.saved ? 'Remove from saved' : 'Save offer'}
                outline
                tone={blue}
                disabled={busy}
                onPress={() =>
                  run(async () => {
                    const result = await market.save(id, !item.saved);
                    set({ ...item, ...result });
                    feedback.success(result.saved ? 'Offer saved' : 'Offer removed from saved');
                  })
                }
              />
              <View style={s.card}>
                <Text style={s.title}>Contact farmer</Text>
                <Text style={s.text}>
                  Confirm availability, price, payment and delivery directly with the farmer. AeroGreen
                  does not process payment.
                </Text>
                <View style={s.row}>
                  <Btn
                    style={s.flex}
                    label="Call"
                    tone={blue}
                    disabled={busy}
                    onPress={() => run(() => contact(false))}
                  />
                  <Btn
                    style={s.flex}
                    label="WhatsApp"
                    disabled={busy}
                    onPress={() => run(() => contact(true))}
                  />
                </View>
              </View>
              {show ? (
                <View style={s.card}>
                  <Input
                    label="Reason for reporting"
                    maxLength={300}
                    value={reason}
                    onChangeText={change}
                  />
                  <Btn
                    label="Submit report"
                    disabled={busy || reason.trim().length < 3}
                    onPress={() =>
                      run(async () => {
                        await market.report(id, reason);
                        report(false);
                        feedback.success('Report sent for review');
                      })
                    }
                  />
                </View>
              ) : (
                <Btn label="Report listing" outline tone="#944034" onPress={() => report(true)} />
              )}
            </>
          )}
        </>
      )}
    </Page>
  );
}
