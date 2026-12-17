import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AuthPrimaryButton } from '../../components/auth/AuthButtons';
import { AuthShell } from '../../components/auth/AuthShell';
import { radii } from '../../theme';

const POLICIES = [
  {
    title: '1. Account & Contact Data',
    body: 'Your name, email, phone number, and regional district are stored securely in PostgreSQL to authenticate your account and isolate your farm records.',
  },
  {
    title: '2. Spatial Field Boundaries',
    body: 'Drawn polygons are stored as WGS84 geometries in PostGIS. User-drawn boundaries are for agricultural planning only and never represent legal land ownership or cadastral titles.',
  },
  {
    title: '3. Evidence-Based Analytics',
    body: 'Land-cover, elevation, weather, and modelled soil data are queried from documented public geospatial providers (Open-Meteo, ISRIC SoilGrids, OpenStreetMap) with full source attribution and limitations.',
  },
  {
    title: '4. Optional Data Sharing',
    body: 'Sharing anonymized crop analytics is strictly optional and does not restrict your access to AeroGreen.',
  },
];

export function ConsentScreen({ navigation }) {
  return (
    <AuthShell compactHeader onBack={() => navigation.goBack()}>
      <Text style={styles.heading}>Data &amp; Privacy</Text>
      <Text style={styles.subheading}>
        How AeroGreen collects, stores, and protects your farm records.
      </Text>

      <View style={styles.card}>
        {POLICIES.map((item, idx) => (
          <View
            key={item.title}
            style={[
              styles.block,
              idx === POLICIES.length - 1 && styles.lastBlock,
            ]}>
            <Text style={styles.blockTitle}>{item.title}</Text>
            <Text style={styles.blockBody}>{item.body}</Text>
          </View>
        ))}
      </View>

      <AuthPrimaryButton
        title="I Understand"
        onPress={() => navigation.goBack()}
      />
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  heading: {
    fontSize: 27,
    fontWeight: '800',
    color: '#113B26',
    letterSpacing: -0.3,
  },
  subheading: {
    fontSize: 14.5,
    color: '#5B6D62',
    marginTop: 4,
    marginBottom: 18,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.2,
    borderColor: '#DCE4DE',
    borderRadius: radii.lg,
    padding: 18,
    marginBottom: 20,
  },
  block: {
    marginBottom: 14,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#ECF1ED',
  },
  lastBlock: {
    marginBottom: 0,
    paddingBottom: 0,
    borderBottomWidth: 0,
  },
  blockTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#146B3A',
    marginBottom: 4,
  },
  blockBody: {
    fontSize: 13.5,
    color: '#34463C',
    lineHeight: 20,
  },
});

export default ConsentScreen;
