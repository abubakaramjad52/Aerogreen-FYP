import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { getCropDoctorReferenceImage } from '../AppImages';
import { CARD_HORIZONTAL_WIDTH } from '../Dimensions';
import { colors, radii, shadows, spacing, typography } from '../theme';
import { formatCategoryLabel } from '../utils/formatters';
import { StatusBadge } from './common/StatusBadge';

export function DiseaseCard({ disease, onPress }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <Image
        source={getCropDoctorReferenceImage(disease.image_key)}
        style={styles.image}
        resizeMode="cover"
      />
      <View style={styles.body}>
        <StatusBadge
          label={formatCategoryLabel(disease.pathogen_type)}
          tone="error"
          style={styles.badge}
        />
        <Text style={styles.title} numberOfLines={1}>
          {disease.name}
        </Text>
        <Text style={styles.desc} numberOfLines={2}>
          {disease.short_description}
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
  image: {
    width: '100%',
    height: 118,
    backgroundColor: colors.softGreen,
  },
  body: {
    padding: spacing.md,
  },
  badge: { marginBottom: spacing.xs },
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

export default DiseaseCard;
