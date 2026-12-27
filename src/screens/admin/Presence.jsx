import React, { useEffect, useState } from 'react';
import { AppState, View, Pressable, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bell, X } from 'lucide-react-native';
import api from '../../services/apiClient';
import { ROUTES } from '../../constants/routes';
import { colors as c } from '../../theme';

export default function Presence({ navigation }) {
  const { top } = useSafeAreaInsets();
  const [notice, set] = useState(null),
    [dismissed, hide] = useState('');
  useEffect(() => {
    let current = true,
      reading = false;
    async function pulse() {
      if (!current || reading || ['background', 'inactive'].includes(AppState.currentState)) return;
      reading = true;
      try {
        const { data } = await api.post('/presence');
        if (current) set(data.notice);
      } catch {
        if (current) set(null);
      } finally {
        reading = false;
      }
    }
    pulse();
    const timer = setInterval(pulse, 60000);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') pulse();
    });
    return () => {
      current = false;
      clearInterval(timer);
      sub.remove();
    };
  }, []);
  const id = notice?.id + '-' + notice?.revision;
  if (!notice || dismissed === id) return null;
  return (
    <View
      style={{
        position: 'absolute',
        top: top + 6,
        left: 12,
        right: 12,
        zIndex: 50,
        elevation: 8,
        borderRadius: 18,
        backgroundColor: c.primary,
        flexDirection: 'row',
        alignItems: 'center',
        paddingLeft: 14,
      }}
    >
      <Bell size={20} color={c.softGreen} />
      <Pressable
        accessibilityRole="button"
        accessibilityLiveRegion="polite"
        style={{ flex: 1, padding: 12 }}
        onPress={() => {
          hide(id);
          navigation.navigate(ROUTES.NOTIFICATIONS);
        }}
      >
        <Text style={{ color: c.white, fontSize: 15, fontWeight: '700' }} numberOfLines={2}>
          {notice.title}
        </Text>
        <Text style={{ color: c.softGreen, marginTop: 3 }} numberOfLines={2}>
          {notice.message}
        </Text>
        <Text style={{ color: c.white, marginTop: 4, fontWeight: '600' }}>Open inbox →</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Dismiss banner"
        style={{ width: 46, height: 48, justifyContent: 'center', alignItems: 'center' }}
        onPress={() => hide(id)}
      >
        <X size={20} color={c.white} />
      </Pressable>
    </View>
  );
}
