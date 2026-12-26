import {feedback} from '../../utils/feedback';
import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { ScreenHeader } from '../../components/common/ScreenHeader';
import { TextInputField } from '../../components/common/TextInputField';
import { fieldService } from '../../services/fieldService';
import { taskService } from '../../services/taskService';
import { colors, radii, spacing, typography } from '../../theme';
import { extractApiError } from '../../utils/formatters';

const CATEGORIES = [
  { key: 'irrigation', label: 'Irrigation' },
  { key: 'fertilization', label: 'Fertilization' },
  { key: 'scouting', label: 'Scouting' },
  { key: 'soil_sampling', label: 'Soil Sampling' },
  { key: 'harvesting', label: 'Harvesting' },
  { key: 'general_maintenance', label: 'Maintenance' },
];

const PRIORITIES = ['low', 'medium', 'high'];

export function AddTaskScreen({ navigation, route }) {
  const editingTask = route?.params?.task || null;
  const [fields, setFields] = useState([]);
  const [title, setTitle] = useState(editingTask?.title || '');
  const [description, setDescription] = useState(editingTask?.description || '');
  const [parcelId, setParcelId] = useState(editingTask?.parcel_id || null);
  const [category, setCategory] = useState(editingTask?.category || 'irrigation');
  const [priority, setPriority] = useState(editingTask?.priority || 'medium');
  const [dueDate, setDueDate] = useState(
    editingTask?.due_date ? editingTask.due_date.slice(0, 10) : '',
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fieldService.listFields().then(setFields).catch(() => {});
  }, []);

  async function handleSave() {
    if (title.trim().length < 2) {
      feedback.warning('Title Required', 'Enter a short task title.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim() || null,
        parcel_id: parcelId,
        category,
        priority,
        due_date: dueDate.trim() ? `${dueDate.trim()}T12:00:00Z` : null,
      };
      if (editingTask) {
        await taskService.updateTask(editingTask.id, payload);
      } else {
        await taskService.createTask(payload);
      }
      feedback.success(editingTask ? 'Task updated' : 'Task created');
      navigation.goBack();
    } catch (err) {
      feedback.error('Save Failed', extractApiError(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScreenHeader
        title={editingTask ? 'Edit Task' : 'Create Agricultural Task'}
        onBack={() => navigation.goBack()}
      />
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Card>
          <TextInputField
            label="Task Title"
            required
            value={title}
            onChangeText={setTitle}
            placeholder="e.g. Apply first urea top-dressing"
            autoCapitalize="sentences"
          />
          <TextInputField
            label="Description (Optional)"
            value={description}
            onChangeText={setDescription}
            multiline
            placeholder="Dosage, field block, equipment required..."
          />

          <Text style={styles.label}>Category</Text>
          <View style={styles.chipRow}>
            {CATEGORIES.map(c => (
              <Pressable
                key={c.key}
                onPress={() => setCategory(c.key)}
                style={[styles.chip, category === c.key && styles.chipActive]}>
                <Text style={[styles.chipText, category === c.key && styles.chipTextActive]}>
                  {c.label}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.label}>Priority</Text>
          <View style={styles.chipRow}>
            {PRIORITIES.map(p => (
              <Pressable
                key={p}
                onPress={() => setPriority(p)}
                style={[styles.chip, priority === p && styles.chipActive]}>
                <Text style={[styles.chipText, priority === p && styles.chipTextActive]}>
                  {p.toUpperCase()}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.label}>Associate With Field (Optional)</Text>
          <View style={styles.chipRow}>
            <Pressable
              onPress={() => setParcelId(null)}
              style={[styles.chip, parcelId === null && styles.chipActive]}>
              <Text style={[styles.chipText, parcelId === null && styles.chipTextActive]}>
                General Farm
              </Text>
            </Pressable>
            {fields.map(f => (
              <Pressable
                key={f.id}
                onPress={() => setParcelId(f.id)}
                style={[styles.chip, parcelId === f.id && styles.chipActive]}>
                <Text style={[styles.chipText, parcelId === f.id && styles.chipTextActive]}>
                  {f.name}
                </Text>
              </Pressable>
            ))}
          </View>

          <TextInputField
            label="Due Date (YYYY-MM-DD, Optional)"
            value={dueDate}
            onChangeText={setDueDate}
            placeholder="2026-12-20"
          />

          <Button
            title={editingTask ? 'Save Changes' : 'Create Task'}
            onPress={handleSave}
            loading={saving}
          />
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xxxl },
  label: { ...typography.captionBold, color: colors.textPrimary, marginBottom: spacing.xs },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: spacing.md },
  chip: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.round,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    marginRight: spacing.xs,
    marginBottom: spacing.xs,
    backgroundColor: colors.background,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { ...typography.caption, color: colors.textPrimary },
  chipTextActive: { color: colors.white, fontWeight: '600' },
});

export default AddTaskScreen;
