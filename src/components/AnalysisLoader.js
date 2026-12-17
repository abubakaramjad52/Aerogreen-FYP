import React, { useEffect, useRef } from 'react';
import {
  ActivityIndicator,
  Animated,
  Image,
  Modal,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { colors, radii, shadows, spacing, typography } from '../theme';

export function AnalysisLoader({
  visible = false,
  imageUri = null,
  statusText = 'Uploading plant image...',
  uploadProgress = 0,
}) {
  const scanAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) {
      return undefined;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(scanAnim, {
          toValue: 1,
          duration: 1400,
          useNativeDriver: true,
        }),
        Animated.timing(scanAnim, {
          toValue: 0,
          duration: 1400,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [scanAnim, visible]);

  const translateY = scanAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 174],
  });

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text style={styles.title}>AI Crop Doctor Analysis</Text>

          <View style={styles.previewWrap}>
            {imageUri ? (
              <Image source={{ uri: imageUri }} style={styles.image} resizeMode="cover" />
            ) : null}
            <Animated.View
              style={[styles.scanBar, { transform: [{ translateY }] }]}
              pointerEvents="none"
            />
          </View>

          <View style={styles.statusRow}>
            <ActivityIndicator size="small" color={colors.primary} />
            <Text style={styles.statusText}>{statusText}</Text>
          </View>

          {uploadProgress > 0 && uploadProgress <= 100 ? (
            <View style={styles.progressWrap}>
              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { width: `${uploadProgress}%` }]} />
              </View>
              <Text style={styles.progressPct}>{uploadProgress}%</Text>
            </View>
          ) : null}

          <Text style={styles.helper}>
            Validating image with Pillow and running backend plant health pipeline...
          </Text>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(18, 55, 42, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  card: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    padding: spacing.xl,
    alignItems: 'center',
    ...shadows.floating,
  },
  title: {
    ...typography.h3,
    color: colors.primary,
    marginBottom: spacing.md,
  },
  previewWrap: {
    width: '100%',
    height: 180,
    borderRadius: radii.lg,
    overflow: 'hidden',
    backgroundColor: colors.deepPine,
    marginBottom: spacing.lg,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  scanBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 4,
    backgroundColor: '#FFD166',
    shadowColor: '#FFD166',
    shadowOpacity: 0.9,
    shadowRadius: 6,
    elevation: 4,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  statusText: {
    ...typography.subtitle,
    color: colors.textPrimary,
    marginLeft: spacing.sm,
  },
  progressWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    marginBottom: spacing.sm,
  },
  progressTrack: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.softGreen,
    overflow: 'hidden',
    marginRight: spacing.sm,
  },
  progressFill: {
    height: 6,
    backgroundColor: colors.secondary,
  },
  progressPct: {
    ...typography.micro,
    color: colors.primary,
    fontWeight: '700',
    minWidth: 34,
    textAlign: 'right',
  },
  helper: {
    ...typography.caption,
    color: colors.textSecondary,
    textAlign: 'center',
  },
});

export default AnalysisLoader;
