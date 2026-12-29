import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { Edit3, Settings, Shield, User } from 'lucide-react-native';
import { currentRole, roleNames } from '../../constants/accountTypes';
import { ROUTES } from '../../constants/routes';
import { formatDateShort, getInitials } from '../../utils/formatters';
import { colors } from '../../theme';
export default function Identity({ user, navigation }) {
  const role = roleNames[currentRole(user)] || 'Member';
  return (
    <View
      style={{
        borderRadius: 21,
        backgroundColor: colors.primary,
        padding: 18,
        gap: 15,
        marginBottom: 14,
      }}
    >
      <View style={{ flexDirection: 'row', gap: 13, alignItems: 'center' }}>
        <View
          style={{
            width: 58,
            height: 58,
            borderRadius: 29,
            backgroundColor: '#DCF2D9',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {user?.full_name ? (
            <Text
              style={{ color: colors.primary, fontSize: 22, fontWeight: '800' }}
            >
              {getInitials(user.full_name)}
            </Text>
          ) : (
            <User color={colors.primary} />
          )}
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={{ fontSize: 12, color: '#CBEBC9', fontWeight: '700' }}>
            {role.toUpperCase()}
          </Text>
          <Text style={{ fontSize: 21, color: 'white', fontWeight: '800' }}>
            {user?.full_name || 'My account'}
          </Text>
          {!!user?.created_at && (
            <Text style={{ fontSize: 12, color: '#DBEEDF' }}>
              Member since {formatDateShort(user.created_at)}
            </Text>
          )}
        </View>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Shield color="#CBEBC9" size={15} />
        <Text style={{ color: 'white', fontSize: 13 }}>
          {user?.is_verified ? 'Verified account' : 'Verification pending'}
        </Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {[
          [Edit3, 'Edit profile', ROUTES.EDIT_PROFILE],
          [Settings, 'Settings', ROUTES.SETTINGS],
        ].map(([Icon, label, route]) => (
          <Pressable
            key={label}
            accessibilityRole="button"
            accessibilityLabel={label}
            onPress={() => navigation.navigate(route)}
            style={({ pressed }) => ({
              flex: 1,
              opacity: pressed ? 0.72 : 1,
              backgroundColor: '#E6F4E4',
              borderRadius: 13,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              minHeight: 44,
              padding: 6,
            })}
          >
            <Icon size={17} color={colors.primary} />
            <Text
              style={{
                color: colors.primary,
                fontWeight: '700',
                flexShrink: 1,
              }}
            >
              {label}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
