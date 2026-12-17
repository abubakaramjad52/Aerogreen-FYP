import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { getCropDoctorReferenceImage } from '../AppImages';
import { CARD_HORIZONTAL_WIDTH } from '../Dimensions';
import { colors, radii, shadows, spacing, typography } from '../theme';

export function DeficiencyCard({ deficiency, onPress }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <View style={styles.imageWrap}>
        <Image
          source={getCropDoctorReferenceImage(deficiency.image_key)}
          style={styles.image}
          resizeMode="cover"
        />
        <View style={styles.symbolPill}>
          <Text style={styles.symbolText}>{deficiency.nutrient_symbol}</Text>
        </View>
      </View>
      <View style={styles.body}>
        <Text style={styles.zone} numberOfLines={1}>
          {deficiency.primary_leaf_zone}
        </Text>
        <Text style={styles.title} numberOfLines={1}>
          {deficiency.name}
        </Text>
        <Text style={styles.desc} numberOfLines={2}>
          {deficiency.short_description}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    width: CARD_HORIZONTAL_WIDTH,
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: '#E5ECE6',
    marginRight: spacing.md,
    overflow: 'hidden',
    ...shadows.card,
  },
  pressed: { opacity: 0.88 },
  imageWrap: { position: 'relative' },
  image: {
    width: '100%',
    height: 118,
    backgroundColor: colors.softGreen,
  },
  symbolPill: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.sm,
    minWidth: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.primary,
    borderWidth: 2,
    borderColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  symbolText: {
    ...typography.captionBold,
    color: colors.white,
  },
  body: {
    padding: spacing.md,
  },
  zone: {
    ...typography.micro,
    color: '#8B5E13',
    fontWeight: '600',
    marginBottom: 2,
  },
  title: {
    ...typography.subtitle,
    color: colors.textPrimary,
  },
  desc: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 4,
  },
});

export default DeficiencyCard;
