// AeroGreen Doctor4 integration
import React from 'react';
import { Pressable, StatusBar, StyleSheet, Text, View } from 'react-native';
import { ArrowLeft, Menu } from 'lucide-react-native';
import { colors, spacing, typography } from '../../theme';

export function ScreenHeader({
  title,
  subtitle = null,
  onBack = null,
  onMenu = null,
  rightElement = null,
  dark: originalDark = false,
}) {
  const dark = true;
  const iconColor = dark ? colors.white : colors.primary;

  return (
    <View style={[styles.header, dark && styles.headerDark]}>
      <StatusBar
        barStyle={dark ? 'light-content' : 'dark-content'}
        backgroundColor={dark ? colors.primary : colors.surface}
      />
      <View style={styles.leftRow}>
        {onMenu ? (
          <Pressable onPress={onMenu} style={[styles.iconBtn, dark && styles.iconBtnDark]} hitSlop={8}>
            <Menu size={21} color={iconColor} />
          </Pressable>
        ) : onBack ? (
          <Pressable onPress={onBack} style={[styles.iconBtn, dark && styles.iconBtnDark]} hitSlop={8}>
            <ArrowLeft size={21} color={iconColor} />
          </Pressable>
        ) : null}
        <View style={styles.titleWrap}>
          <Text style={[styles.title, dark && styles.titleDark]} numberOfLines={1}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={[styles.subtitle, dark && styles.subtitleDark]} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
      </View>
      {rightElement ? <View style={[styles.right,!originalDark&&{backgroundColor:colors.softGreen,borderRadius:15}]}>{rightElement}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerDark: {
    backgroundColor: colors.primary,
    borderBottomColor: 'rgba(255,255,255,0.12)',
  },
  leftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.softGreen,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  iconBtnDark: {
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  titleWrap: {
    flex: 1,
  },
  title: {
    ...typography.h3,
    color: colors.textPrimary,
  },
  titleDark: {
    color: colors.white,
  },
  subtitle: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 1,
  },
  subtitleDark: {
    color: colors.sage,
  },
  right: {
    marginLeft: spacing.sm,
  },
});

export default ScreenHeader;
