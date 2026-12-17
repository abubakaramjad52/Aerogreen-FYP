import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Camera, Image as ImageIcon, Sun, UploadCloud } from 'lucide-react-native';
import { Button } from './common/Button';
import { Card } from './common/Card';
import { colors, radii, spacing, typography } from '../theme';

export function ImageUploadCard({ onTakePhoto, onPickGallery, disabled = false }) {
  return (
    <Card style={styles.card}>
      <View style={styles.iconCircle}>
        <UploadCloud size={26} color={colors.primary} />
      </View>
      <Text style={styles.title}>Scan a Plant, Leaf, or Fruit</Text>
      <Text style={styles.subtitle}>
        Use your phone camera or choose an existing clear daylight photo for structured plant health
        analysis.
      </Text>

      <View style={styles.btnRow}>
        <Button
          title="Take Photo"
          onPress={onTakePhoto}
          disabled={disabled}
          icon={<Camera size={17} color={colors.white} />}
          style={styles.leftBtn}
        />
        <Button
          title="Gallery"
          variant="outline"
          onPress={onPickGallery}
          disabled={disabled}
          icon={<ImageIcon size={17} color={colors.primary} />}
          style={styles.rightBtn}
        />
      </View>

      <View style={styles.metaBox}>
        <View style={styles.tipRow}>
          <Sun size={14} color={colors.secondary} />
          <Text style={styles.tipText}>
            Capture in bright natural light with visible leaf veins, spots, or yellowing in sharp focus.
          </Text>
        </View>
        <Text style={styles.formatText}>Supported formats: JPEG, PNG · Maximum size: 8 MB</Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    alignItems: 'center',
    padding: spacing.lg,
  },
  iconCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: colors.softGreen,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  title: {
    ...typography.h3,
    color: colors.textPrimary,
    textAlign: 'center',
  },
  subtitle: {
    ...typography.caption,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: spacing.xs,
    marginBottom: spacing.lg,
  },
  btnRow: {
    flexDirection: 'row',
    width: '100%',
    marginBottom: spacing.md,
  },
  leftBtn: { flex: 1.15, marginRight: spacing.xs },
  rightBtn: { flex: 1, marginLeft: spacing.xs },
  metaBox: {
    width: '100%',
    backgroundColor: colors.background,
    borderRadius: radii.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  tipRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  tipText: {
    ...typography.micro,
    color: colors.textPrimary,
    flex: 1,
    marginLeft: spacing.xs + 2,
  },
  formatText: {
    ...typography.micro,
    color: colors.textSecondary,
    marginTop: spacing.xs + 2,
  },
});

export default ImageUploadCard;
