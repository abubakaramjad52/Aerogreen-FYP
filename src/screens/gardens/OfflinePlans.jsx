import React, { useState, useEffect } from 'react';
import { Text, View, ScrollView } from 'react-native';
import { CloudOff, ChevronDown } from 'lucide-react-native';
import { Chart } from './LayoutPlanner';
import { s, Tap, Btn } from './GardenUI';
import { copies } from '../../services/planCache';
export default function OfflinePlans({ owner, retry }) {
  const [rows, set] = useState(null),
    [open, show] = useState(null);
  useEffect(() => {
    let live = true;
    copies(owner)
      .then((r) => {
        if (live) set(r);
      })
      .catch(() => {
        if (live) set([]);
      });
    return () => {
      live = false;
    };
  }, [owner]);
  const content = (
    <>
      <View style={s.card}>
        <View style={s.row}>
          <CloudOff color="#286344" />
          <Text style={s.title}>Offline layouts</Text>
        </View>
        <Text style={s.body}>
          Read-only copies on this device. Reconnect for changes and live care advice.
        </Text>
        {retry && <Btn label="Reconnect" onPress={retry} />}
      </View>
      {rows?.length === 0 && (
        <Text style={s.body}>Open a saved layout online to keep a copy here.</Text>
      )}
      {rows?.map((r) => (
        <View key={r.id}>
          <Tap style={[s.card, s.row]} onPress={() => show(open === r.id ? null : r.id)}>
            <View style={{ flex: 1 }}>
              <Text style={s.title}>{r.name}</Text>
              <Text style={s.body}>
                {r.stale ? 'Older plan · ' : ''}
                {new Date(r.at).toLocaleString()}
              </Text>
            </View>
            <ChevronDown color="#286344" />
          </Tap>
          {open === r.id && <Chart result={r.result} />}
        </View>
      ))}
    </>
  );
  return retry ? (
    <ScrollView
      style={{ backgroundColor: '#F4F8F0' }}
      contentContainerStyle={{ padding: 22, paddingTop: 64, paddingBottom: 70, gap: 12 }}
    >
      {content}
    </ScrollView>
  ) : (
    content
  );
}
