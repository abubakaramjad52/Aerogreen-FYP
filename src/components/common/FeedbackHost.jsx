import React, { useEffect, useReducer, useRef } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AlertCircle, CheckCircle2, Info, ShieldAlert, X } from 'lucide-react-native';
import { colors } from '../../theme';
import { feedback, feedbackReducer, isToast, subscribeFeedback } from '../../utils/feedback';

const danger = '#A33129';
const tones = {
  success: [CheckCircle2, colors.primary, colors.softGreen],
  error: [AlertCircle, danger, colors.errorBg],
  warning: [AlertCircle, '#905A11', colors.warningBg],
  info: [Info, colors.primary, colors.softGreen],
  confirm: [ShieldAlert, colors.primary, colors.softGreen],
};
function Mark({ kind, large = false }) {
  const [Icon, ink, bg] = tones[kind];
  return (
    <View style={[s.mark, large && s.large, { backgroundColor: bg }]}>
      <Icon size={large ? 29 : 22} color={ink} strokeWidth={2.2} />
    </View>
  );
}
function Toast({ item, close }) {
  const insets = useSafeAreaInsets();
  const progress = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let active = true,
      timer,
      animation;
    const duration = item.message ? 4200 : 3000;
    async function show() {
      let reduced = true,
        timeout = duration;
      try {
        reduced = await AccessibilityInfo.isReduceMotionEnabled();
        if (await AccessibilityInfo.isScreenReaderEnabled()) timeout = 9000;
        if (Platform.OS === 'android' && AccessibilityInfo.getRecommendedTimeoutMillis) {
          timeout = await AccessibilityInfo.getRecommendedTimeoutMillis(timeout);
        }
      } catch {}
      if (!active) return;
      if (Platform.OS === 'ios')
        AccessibilityInfo.announceForAccessibility(
          [item.title, item.message].filter(Boolean).join('. '),
        );
      if (reduced) progress.setValue(1);
      else {
        animation = Animated.timing(progress, { toValue: 1, duration: 180, useNativeDriver: true });
        animation.start();
      }
      timer = setTimeout(close, timeout);
    }
    show();
    return () => {
      active = false;
      clearTimeout(timer);
      animation?.stop();
    };
  }, [item, progress, close]);
  return (
    <View pointerEvents="box-none" style={[s.rail, { top: insets.top + 10 }]}>
      <Animated.View
        style={[
          s.toast,
          {
            opacity: progress,
            transform: [
              { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [-10, 0] }) },
            ],
          },
        ]}
      >
        <Mark kind="success" />
        <View style={s.flex} accessible accessibilityLiveRegion="polite">
          <Text style={s.toastTitle}>{item.title}</Text>
          {!!item.message && <Text style={s.toastText}>{item.message}</Text>}
        </View>
        <Pressable
          accessibilityLabel="Dismiss message"
          accessibilityRole="button"
          onPress={close}
          style={({ pressed }) => [s.close, pressed && s.pressed]}
        >
          <X size={19} color={colors.primary} />
        </Pressable>
      </Animated.View>
    </View>
  );
}
function Dialog({ item, finish }) {
  const buttons = item.actions.length
    ? item.actions
    : [{ text: item.kind === 'error' ? 'Close' : 'Got it' }];
  const cancel = buttons.find((b) => b.style === 'cancel');
  const risky = buttons.some((b) => b.style === 'destructive');
  function escape() {
    if (cancel) finish(cancel);
    else if (!item.actions.length) finish();
  }
  return (
    <Modal visible transparent animationType="fade" onRequestClose={escape} statusBarTranslucent>
      <View style={s.scrim} accessibilityViewIsModal onAccessibilityEscape={escape}>
        <View style={s.dialog}>
          <ScrollView
            bounces={false}
            contentContainerStyle={s.inner}
            keyboardShouldPersistTaps="handled"
          >
            <Mark large kind={risky ? 'error' : item.kind} />
            <View accessible accessibilityRole="alert" accessibilityLiveRegion="assertive">
              <Text style={s.title}>{item.title}</Text>
              {!!item.message && (
                <Text selectable style={s.message}>
                  {item.message}
                </Text>
              )}
            </View>
            <View style={[s.actions, buttons.length === 2 && s.pair]}>
              {buttons.map((button, i) => {
                const quiet = button.style === 'cancel',
                  red = button.style === 'destructive' && risky;
                return (
                  <Pressable
                    key={i}
                    accessibilityRole="button"
                    onPress={() => finish(button)}
                    style={({ pressed }) => [
                      s.action,
                      buttons.length === 2 && s.half,
                      quiet && s.quiet,
                      red && s.red,
                      pressed && s.pressed,
                    ]}
                  >
                    <Text style={[s.label, quiet && s.quietText]}>{button.text}</Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

function Notice({ item, dispatch }) {
  const taken = useRef(false);
  const finish = React.useCallback(
    (button) => {
      if (taken.current) return;
      taken.current = true;
      dispatch({ type: 'close', id: item.id });
      if (button?.onPress) {
        Promise.resolve()
          .then(() => button.onPress())
          .catch(() => {
            feedback.error('Action interrupted', 'Check your changes before trying again.');
          });
      }
    },
    [dispatch, item.id],
  );
  useEffect(() => {
    if (!isToast(item)) Keyboard.dismiss();
  }, [item]);
  return isToast(item) ? <Toast item={item} close={finish} /> : <Dialog item={item} finish={finish} />;
}

export default function FeedbackHost() {
  const [queue, dispatch] = useReducer(feedbackReducer, []);
  useEffect(() => subscribeFeedback((item) => dispatch({ type: 'show', item })), []);
  return queue.length ? <Notice key={queue[0].id} item={queue[0]} dispatch={dispatch} /> : null;
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  rail: { position: 'absolute', left: 12, right: 12, zIndex: 500, alignItems: 'center' },
  toast: {
    width: '100%',
    maxWidth: 490,
    backgroundColor: colors.surface,
    borderRadius: 20,
    borderColor: colors.border,
    borderWidth: 1,
    paddingVertical: 10,
    paddingLeft: 13,
    paddingRight: 5,
    flexDirection: 'row',
    gap: 11,
    alignItems: 'center',
    elevation: 8,
    shadowColor: colors.deepPine,
    shadowOpacity: 0.17,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 5 },
  },
  mark: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  large: { width: 56, height: 56, borderRadius: 20 },
  toastTitle: { fontWeight: '700', color: colors.primary, fontSize: 16 },
  toastText: { fontSize: 14, lineHeight: 20, marginTop: 3, color: colors.textPrimary },
  close: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center', borderRadius: 22 },
  scrim: {
    flex: 1,
    backgroundColor: colors.overlay,
    padding: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  dialog: {
    width: '100%',
    maxWidth: 398,
    maxHeight: '83%',
    borderRadius: 26,
    overflow: 'hidden',
    backgroundColor: colors.surface,
    elevation: 10,
  },
  inner: { padding: 23, gap: 15 },
  title: { fontSize: 21, fontWeight: '800', letterSpacing: -0.3, color: colors.textPrimary },
  message: { marginTop: 8, fontSize: 15, lineHeight: 22, color: '#465D50' },
  actions: { gap: 10, marginTop: 5 },
  pair: { flexDirection: 'row', flexWrap: 'wrap' },
  action: {
    minHeight: 49,
    backgroundColor: colors.primary,
    borderRadius: 15,
    paddingHorizontal: 12,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  half: { flexGrow: 1, flexBasis: 110 },
  quiet: { backgroundColor: colors.softGreen },
  red: { backgroundColor: danger },
  label: { color: colors.white, fontSize: 15, fontWeight: '700', textAlign: 'center' },
  quietText: { color: colors.primary },
  pressed: { opacity: 0.72 },
});
