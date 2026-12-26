import {feedback} from '../../utils/feedback';
import React, { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Edit3, Trash2 } from 'lucide-react-native';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { ScreenHeader } from '../../components/common/ScreenHeader';
import { ErrorState, LoadingState } from '../../components/common/StateViews';
import { StatusBadge } from '../../components/common/StatusBadge';
import { ROUTES } from '../../constants/routes';
import { taskService } from '../../services/taskService';
import { colors, radii, spacing, typography } from '../../theme';
import { extractApiError, formatCategoryLabel, formatDateShort } from '../../utils/formatters';

const STATUSES = ['pending', 'in_progress', 'completed'];

export function TaskDetailsScreen({ navigation, route }) {
  const { taskId } = route.params;
  const [task, setTask] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadTask = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await taskService.getTask(taskId);
      setTask(data);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load task details.'));
    } finally {
      setLoading(false);
    }
  }, [taskId]);

  useFocusEffect(
    useCallback(() => {
      loadTask();
    }, [loadTask]),
  );

  async function changeStatus(nextStatus) {
    try {
      const updated = await taskService.updateTask(taskId, { status: nextStatus });
      setTask(updated);
      feedback.success('Task status updated');
    } catch (err) {
      feedback.error('Update Failed', extractApiError(err));
    }
  }

  function confirmDelete() {
    feedback.confirm('Delete Task', 'Are you sure you want to permanently delete this task?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await taskService.deleteTask(taskId);
            feedback.success('Task deleted');
            navigation.goBack();
          } catch (err) {
            feedback.error('Delete Failed', extractApiError(err));
          }
        },
      },
    ]);
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScreenHeader
        title="Task Details"
        onBack={() => navigation.goBack()}
        rightElement={
          task ? (
            <Pressable
              onPress={() => navigation.navigate(ROUTES.ADD_TASK, { task })}
              style={styles.iconBtn}>
              <Edit3 size={17} color={colors.primary} />
            </Pressable>
          ) : null
        }
      />

      {loading ? (
        <LoadingState message="Loading task..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadTask} />
      ) : task ? (
        <ScrollView contentContainerStyle={styles.scroll}>
          <Card style={styles.card}>
            <Text style={styles.title}>{task.title}</Text>
            <View style={styles.badgeRow}>
              <StatusBadge label={formatCategoryLabel(task.category)} tone="info" />
              <StatusBadge
                label={task.priority.toUpperCase()}
                tone={task.priority === 'high' ? 'error' : 'warning'}
                style={styles.mlSm}
              />
            </View>
            <Text style={styles.meta}>Field: {task.parcel_name || 'General Farm'}</Text>
            <Text style={styles.meta}>Due Date: {formatDateShort(task.due_date)}</Text>
            <Text style={styles.meta}>Created: {formatDateShort(task.created_at)}</Text>
            {task.description ? <Text style={styles.desc}>{task.description}</Text> : null}
          </Card>

          <Card style={styles.card}>
            <Text style={styles.sectionTitle}>Update Status</Text>
            <View style={styles.statusRow}>
              {STATUSES.map(st => (
                <Pressable
                  key={st}
                  onPress={() => changeStatus(st)}
                  style={[styles.statusBtn, task.status === st && styles.statusBtnActive]}>
                  <Text style={[styles.statusText, task.status === st && styles.statusTextActive]}>
                    {formatCategoryLabel(st)}
                  </Text>
                </Pressable>
              ))}
            </View>
          </Card>

          <Button
            title="Delete Task"
            variant="danger"
            onPress={confirmDelete}
            icon={<Trash2 size={16} color={colors.white} />}
          />
        </ScrollView>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.softGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: { marginBottom: spacing.lg },
  title: { ...typography.h2, color: colors.textPrimary, marginBottom: spacing.sm },
  badgeRow: { flexDirection: 'row', marginBottom: spacing.md },
  mlSm: { marginLeft: spacing.xs },
  meta: { ...typography.caption, color: colors.textSecondary, marginBottom: 4 },
  desc: { ...typography.body, color: colors.textPrimary, marginTop: spacing.md },
  sectionTitle: { ...typography.subtitle, color: colors.primary, marginBottom: spacing.md },
  statusRow: { flexDirection: 'row', justifyContent: 'space-between' },
  statusBtn: {
    flex: 1,
    paddingVertical: spacing.sm + 2,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
    alignItems: 'center',
    marginHorizontal: 3,
  },
  statusBtnActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  statusText: { ...typography.captionBold, color: colors.textPrimary },
  statusTextActive: { color: colors.white },
});

export default TaskDetailsScreen;
