// AeroGreen Garden polish v1
import React from 'react';
import { View, StatusBar } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../../theme';
export default function LeafStatus() {
  const { top } = useSafeAreaInsets();
  return (
    <>
      <StatusBar barStyle="light-content" backgroundColor={colors.primary} />
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 0,
          height: top,
          backgroundColor: colors.primary,
          zIndex: 9999,
          elevation: 0,
          shadowOpacity: 0,
        }}
      />
    </>
  );
}
