import React, { useEffect, useState, useRef } from 'react';
import {
  View,
  TextInput,
  Animated,
  Keyboard,
  BackHandler,
  useWindowDimensions,
} from 'react-native';
import { Search, X } from 'lucide-react-native';
import { colors as c } from '../../theme';
import { Tap } from './GardenUI';

export default function GardenSearch({ initial, submit, close }) {
  const [text, type] = useState(initial);
  const { width } = useWindowDimensions();
  const progress = useRef(new Animated.Value(0)).current;
  const input = useRef(null),
    closing = useRef(false);
  const finish = React.useCallback(
    (value) => {
      if (closing.current) return;
      closing.current = true;
      Keyboard.dismiss();
      Animated.timing(progress, { toValue: 0, duration: 150, useNativeDriver: true }).start(
        ({ finished }) => {
          if (finished) value === null ? close() : submit(value.trim());
        },
      );
    },
    [progress, close, submit],
  );
  useEffect(() => {
    const motion = Animated.timing(progress, { toValue: 1, duration: 210, useNativeDriver: true });
    motion.start(({ finished }) => {
      if (finished && !closing.current) input.current?.focus();
    });
    return () => progress.stopAnimation();
  }, [progress]);
  useEffect(() => {
    const handle = BackHandler.addEventListener('hardwareBackPress', () => {
      finish(null);
      return true;
    });
    return () => handle.remove();
  }, [finish]);
  const box = {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
  };
  return (
    <View style={{ flex: 1, overflow: 'hidden' }}>
      <Animated.View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 5,
          transform: [
            { translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [width, 0] }) },
          ],
        }}
      >
        <View
          style={{
            flex: 1,
            flexDirection: 'row',
            alignItems: 'center',
            backgroundColor: c.white,
            borderRadius: 15,
            borderColor: c.secondary,
            borderWidth: 1,
          }}
        >
          <TextInput
            ref={input}
            value={text}
            onChangeText={type}
            maxLength={80}
            style={{
              flex: 1,
              minHeight: 46,
              paddingLeft: 12,
              paddingVertical: 7,
              fontSize: 16,
              color: '#153E2D',
            }}
            returnKeyType="search"
            autoCorrect={false}
            accessibilityLabel="Garden name"
            placeholder="Garden name"
            placeholderTextColor="#537060"
            onSubmitEditing={(e) => finish(e.nativeEvent.text)}
          />
          <Tap style={box} accessibilityLabel="Close search" onPress={() => finish(null)}>
            <X size={19} color={c.primary} />
          </Tap>
        </View>
        <Tap
          style={[box, { backgroundColor: c.primary }]}
          accessibilityLabel="Search"
          onPress={() => finish(text)}
        >
          <Search size={20} color="#fff" />
        </Tap>
      </Animated.View>
    </View>
  );
}
