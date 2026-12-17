import React, { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Bell, CheckCheck } from 'lucide-react-native';
import { Card } from '../../components/common/Card';
import { ScreenHeader } from '../../components/common/ScreenHeader';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/StateViews';
import { notificationService } from '../../services/notificationService';
import { colors, spacing, typography } from '../../theme';
import { extractApiError, formatDateShort } from '../../utils/formatters';

export function NotificationsScreen({ navigation }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const loadNotifications = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const data = await notificationService.listNotifications();
      setItems(data);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load notifications.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadNotifications(false);
    }, [loadNotifications]),
  );

  async function handleReadOne(item) {
    if (item.is_read) return;
    try {
      const updated = await notificationService.markAsRead(item.id);
      setItems(prev => prev.map(n => (n.id === item.id ? updated : n)));
    } catch {
      // Ignore transient failure
    }
  }

  async function handleReadAll() {
    try {
      await notificationService.markAllRead();
      setItems(prev => prev.map(n => ({ ...n, is_read: true })));
    } catch {
      // Ignore
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScreenHeader
        title="Notifications"
        subtitle="In-app database notifications"
        onBack={() => navigation.goBack()}
        rightElement={
          items.some(i => !i.is_read) ? (
            <Pressable onPress={handleReadAll} style={styles.readAllBtn}>
              <CheckCheck size={16} color={colors.primary} />
              <Text style={styles.readAllText}>Mark all</Text>
            </Pressable>
          ) : null
        }
      />

      {loading ? (
        <LoadingState message="Loading notifications..." />
      ) : error ? (
        <ErrorState message={error} onRetry={() => loadNotifications(false)} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => loadNotifications(true)} colors={[colors.primary]} />
          }
          ListEmptyComponent={
            <EmptyState
              icon={<Bell size={28} color={colors.primary} />}
              title="No Notifications Yet"
              description="Field saves, completed land analyses, and task updates appear here."
            />
          }
          renderItem={({ item }) => (
            <Pressable onPress={() => handleReadOne(item)}>
              <Card style={[styles.card, !item.is_read && styles.unreadCard]}>
                <View style={styles.row}>
                  <View style={[styles.dot, !item.is_read && styles.dotUnread]} />
                  <View style={styles.flex}>
                    <View style={styles.titleRow}>
                      <Text style={styles.title}>{item.title}</Text>
                      <Text style={styles.date}>{formatDateShort(item.created_at)}</Text>
                    </View>
                    <Text style={styles.message}>{item.message}</Text>
                  </View>
                </View>
              </Card>
            </Pressable>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  list: { padding: spacing.lg, flexGrow: 1 },
  readAllBtn: { flexDirection: 'row', alignItems: 'center', padding: spacing.xs },
  readAllText: { ...typography.captionBold, color: colors.primary, marginLeft: 4 },
  card: { marginBottom: spacing.md },
  unreadCard: { borderColor: colors.secondary, backgroundColor: '#F2F9F4' },
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.border,
    marginTop: 6,
    marginRight: spacing.sm,
  },
  dotUnread: { backgroundColor: colors.secondary },
  flex: { flex: 1 },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { ...typography.subtitle, color: colors.textPrimary, flex: 1, marginRight: spacing.sm },
  date: { ...typography.micro, color: colors.textSecondary },
  message: { ...typography.body, color: colors.textSecondary, marginTop: 4 },
});

export default NotificationsScreen;
