import React, { useCallback, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { CheckCircle2, Circle, Plus } from 'lucide-react-native';
import { Card } from '../../components/common/Card';
import { ScreenHeader } from '../../components/common/ScreenHeader';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/StateViews';
import { StatusBadge } from '../../components/common/StatusBadge';
import { ROUTES } from '../../constants/routes';
import { taskService } from '../../services/taskService';
import { colors, radii, spacing, typography } from '../../theme';
import { extractApiError, formatCategoryLabel, formatDateShort } from '../../utils/formatters';

const STATUS_FILTERS = [
  { key: null, label: 'All' },
  { key: 'pending', label: 'Pending' },
  { key: 'in_progress', label: 'In Progress' },
  { key: 'completed', label: 'Completed' },
];

export function TasksScreen({ navigation }) {
  const [tasks, setTasks] = useState([]);
  const [filter, setFilter] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const loadTasks = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const data = await taskService.listTasks(filter ? { status: filter } : {});
        setTasks(data);
      } catch (err) {
        setError(extractApiError(err, 'Unable to load farm tasks.'));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [filter],
  );

  useFocusEffect(
    useCallback(() => {
      loadTasks(false);
    }, [loadTasks]),
  );

  async function toggleQuickStatus(task) {
    const nextStatus = task.status === 'completed' ? 'pending' : 'completed';
    try {
      const updated = await taskService.updateTask(task.id, { status: nextStatus });
      setTasks(prev => prev.map(t => (t.id === task.id ? updated : t)));
    } catch {
      // Handled silently on quick toggle
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScreenHeader
        title="Farm Tasks"
        subtitle={`${tasks.length} task(s)`}
        onMenu={() => navigation.getParent()?.openDrawer?.()}
        dark
        rightElement={
          <Pressable
            onPress={() => navigation.navigate(ROUTES.ADD_TASK)}
            style={styles.addBtn}>
            <Plus size={16} color={colors.primary} />
            <Text style={styles.addBtnText}>Add Task</Text>
          </Pressable>
        }
      />

      <View style={styles.bodyWrap}>
        <View style={styles.filterRow}>
        {STATUS_FILTERS.map(f => (
          <Pressable
            key={String(f.key)}
            onPress={() => setFilter(f.key)}
            style={[styles.chip, filter === f.key && styles.chipActive]}>
            <Text style={[styles.chipText, filter === f.key && styles.chipTextActive]}>
              {f.label}
            </Text>
          </Pressable>
        ))}
      </View>

      {loading && tasks.length === 0 ? (
        <LoadingState message="Loading tasks..." />
      ) : error && tasks.length === 0 ? (
        <ErrorState message={error} onRetry={() => loadTasks(false)} />
      ) : (
        <FlatList
          data={tasks}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => loadTasks(true)} colors={[colors.primary]} />
          }
          ListEmptyComponent={
            <EmptyState
              title="No Tasks Found"
              description="Schedule irrigation, fertilization, scouting, soil sampling, or harvesting tasks."
              actionLabel="Create First Task"
              onAction={() => navigation.navigate(ROUTES.ADD_TASK)}
            />
          }
          renderItem={({ item }) => {
            const done = item.status === 'completed';
            return (
              <Card style={styles.card}>
                <View style={styles.row}>
                  <Pressable onPress={() => toggleQuickStatus(item)} style={styles.checkWrap}>
                    {done ? (
                      <CheckCircle2 size={22} color={colors.secondary} />
                    ) : (
                      <Circle size={22} color={colors.textSecondary} />
                    )}
                  </Pressable>
                  <Pressable
                    style={styles.flex}
                    onPress={() => navigation.navigate(ROUTES.TASK_DETAILS, { taskId: item.id })}>
                    <Text style={[styles.title, done && styles.titleDone]}>{item.title}</Text>
                    <Text style={styles.meta}>
                      {formatCategoryLabel(item.category)}
                      {item.parcel_name ? ` · ${item.parcel_name}` : ''}
                      {item.due_date ? ` · Due ${formatDateShort(item.due_date)}` : ''}
                    </Text>
                    <View style={styles.badges}>
                      <StatusBadge
                        label={formatCategoryLabel(item.status)}
                        tone={done ? 'success' : item.status === 'in_progress' ? 'info' : 'neutral'}
                      />
                      <StatusBadge
                        label={item.priority.toUpperCase()}
                        tone={
                          item.priority === 'high'
                            ? 'error'
                            : item.priority === 'medium'
                            ? 'warning'
                            : 'neutral'
                        }
                        style={styles.badgeMl}
                      />
                    </View>
                  </Pressable>
                </View>
              </Card>
            );
          }}
        />
      )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.primary },
  bodyWrap: { flex: 1, backgroundColor: colors.background },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    borderRadius: radii.round,
  },
  addBtnText: { ...typography.captionBold, color: colors.primary, marginLeft: 4 },
  filterRow: {
    flexDirection: 'row',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radii.round,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    marginRight: spacing.xs,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { ...typography.caption, color: colors.textPrimary },
  chipTextActive: { color: colors.white, fontWeight: '600' },
  list: { padding: spacing.lg, paddingBottom: 100, flexGrow: 1, backgroundColor: colors.background },
  card: { marginBottom: spacing.md },
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  checkWrap: { paddingTop: 2, marginRight: spacing.md },
  flex: { flex: 1 },
  title: { ...typography.subtitle, color: colors.textPrimary },
  titleDone: { textDecorationLine: 'line-through', color: colors.textSecondary },
  meta: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  badges: { flexDirection: 'row', marginTop: spacing.sm },
  badgeMl: { marginLeft: spacing.xs },
});

export default TasksScreen;
