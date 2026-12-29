// AeroGreen Doctor4 integration

import React from 'react';
import { Text, View } from 'react-native';
import { Users, Store, Bell, Leaf } from 'lucide-react-native';
import { Page, s, Button, Tap, roleLabels, stamp, useData } from './Common';
import { colors as c } from '../../theme';

export default function Overview({ navigation: nav }) {
  const feed = useData('overview', {}, true),
    d = feed.data;
  return (
    <Page nav={nav} feed={feed} title="Overview">
      <Button label="Disease advisories" light onPress={()=>nav.navigate('StaffCare4')}/>
      {d && (
        <>
          <Tap onPress={() => nav.navigate('StaffUsers')} style={s.hero}>
            <View style={s.row}>
              <Users size={19} color={c.sage} />
              <Text style={[s.tag, { color: c.softGreen }]}>TOTAL USERS</Text>
            </View>
            <Text style={{ color: c.white, fontWeight: '800', fontSize: 44 }}>{d.users}</Text>
            <View style={[s.row, { borderTopWidth: 1, borderColor: '#44725A', paddingTop: 14 }]}>
              {[
                [d.signed_in, 'Signed in'],
                [d.online, 'Active · 2 min'],
                [d.blocked, 'Blocked'],
              ].map(([n, t]) => (
                <View key={t} style={{ flex: 1 }}>
                  <Text style={{ fontSize: 22, fontWeight: '700', color: c.white }}>{n}</Text>
                  <Text style={{ color: c.softGreen, fontSize: 12 }}>{t}</Text>
                </View>
              ))}
            </View>
          </Tap>
          <Text style={s.body}>
            Updated {stamp(d.as_of)} · Refreshes every 30s. Archived users are excluded.
          </Text>
          <View style={s.row}>
            {[
              [Store, d.listings, 'Live listings', 'StaffMarket'],
              [Bell, d.notices, 'Open notices', 'StaffNotices'],
            ].map(([Icon, n, t, r]) => (
              <Tap key={t} onPress={() => nav.navigate(r)} style={[s.card, { flex: 1 }]}>
                <Icon color={c.secondary} />
                <Text style={s.heading}>{n}</Text>
                <Text style={s.body}>{t}</Text>
              </Tap>
            ))}
          </View>
          <Button
            label={'Review reports  ·  ' + d.reports}
            light
            onPress={() => nav.navigate('SmartMarket')}
          />
          <View style={s.card}>
            <Text style={s.title}>Users by account type</Text>
            <Text style={s.body}>
              Signed in counts each account once. Active means the app checked in within two minutes.
            </Text>
            {Object.entries(d.roles).map(([key, n]) => (
              <View key={key} style={{ gap: 6 }}>
                <View style={s.row}>
                  <Text style={[s.body, { flex: 1 }]}>{roleLabels[key] || key}</Text>
                  <Text style={s.label}>{n}</Text>
                </View>
                <View style={{ backgroundColor: c.softGreen, borderRadius: 8, height: 6 }}>
                  <View
                    style={{
                      height: 6,
                      borderRadius: 8,
                      backgroundColor: c.secondary,
                      width: (100 * n) / Math.max(1, d.users) + '%',
                    }}
                  />
                </View>
              </View>
            ))}
            <View style={s.row}>
              <Leaf size={17} color={c.primary} />
              <Text style={s.label}>
                {d.fields} fields · {d.crops} crops
              </Text>
            </View>
          </View>
          <Button label="New announcement" onPress={() => nav.navigate('WriteNotice')} />
          <View style={s.card}>
            <Text style={s.title}>Recent admin activity</Text>
            {!d.activity.length && <Text style={s.body}>Admin actions will appear here.</Text>}
            {d.activity.map((row, i) => (
              <View key={i}>
                <Text style={s.label}>{row.action.replace(/\./g, ' · ')}</Text>
                <Text style={s.body}>
                  {row.actor} · {stamp(row.time)}
                </Text>
              </View>
            ))}
          </View>
        </>
      )}
    </Page>
  );
}
