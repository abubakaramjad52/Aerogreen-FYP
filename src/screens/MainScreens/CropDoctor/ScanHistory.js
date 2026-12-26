import {feedback} from '../../../utils/feedback';
import React, { useCallback, useState } from 'react';
import {
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Eye, ScanLine, Trash2 } from 'lucide-react-native';
import { Card } from '../../../components/common/Card';
import { ScreenHeader } from '../../../components/common/ScreenHeader';
import { EmptyState, ErrorState, LoadingState } from '../../../components/common/StateViews';
import { StatusBadge } from '../../../components/common/StatusBadge';
import { ROUTES } from '../../../constants/routes';
import { cropDoctorService } from '../../../services/cropDoctorService';
import { colors, radii, spacing, typography } from '../../../theme';
import { extractApiError, formatDateShort } from '../../../utils/formatters';

export function ScanHistory({ navigation }) {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const loadHistory = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const data = await cropDoctorService.getHistory(false);
      setReports(data);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load scan history.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadHistory(false);
    }, [loadHistory]),
  );

  function confirmDelete(item) {
    feedback.confirm(
      'Delete Scan Report',
      `Remove "${item.condition_name}" report and its private uploaded image permanently?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await cropDoctorService.deleteReport(item.id);
              feedback.success('Report deleted');
              setReports(prev => prev.filter(r => r.id !== item.id));
            } catch (err) {
              feedback.error('Delete Failed', extractApiError(err));
            }
          },
        },
      ],
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScreenHeader
        title="Scan History"
        subtitle={`${reports.length} persisted scan report(s)`}
        onBack={() => navigation.goBack()}
        dark
      />

      <View style={styles.body}>
        {loading && reports.length === 0 ? (
          <LoadingState message="Loading PostgreSQL scan history..." />
        ) : error && reports.length === 0 ? (
          <ErrorState message={error} onRetry={() => loadHistory(false)} />
        ) : (
          <FlatList
            data={reports}
            keyExtractor={item => item.id}
            contentContainerStyle={styles.list}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => loadHistory(true)}
                colors={[colors.primary]}
              />
            }
            ListEmptyComponent={
              <EmptyState
                icon={<ScanLine size={28} color={colors.primary} />}
                title="No Saved Scans Yet"
                description="Analyze a plant photo in AI Crop Doctor and save your reports to review them anytime."
                actionLabel="Scan a Plant"
                onAction={() => navigation.navigate(ROUTES.CROP_DOCTOR_HOME)}
              />
            }
            renderItem={({ item }) => (
              <Card style={styles.card}>
                <View style={styles.topRow}>
                  <Image
                    source={cropDoctorService.getPrivateImageSource(item.image_endpoint)}
                    style={styles.thumb}
                    resizeMode="cover"
                  />
                  <View style={styles.flex}>
                    <Text style={styles.title} numberOfLines={1}>
                      {item.condition_name}
                    </Text>
                    <Text style={styles.category}>{item.condition_category}</Text>
                    <Text style={styles.date}>
                      {formatDateShort(item.created_at)}
                      {item.plant_type ? ` · ${item.plant_type}` : ''}
                    </Text>
                    <View style={styles.badgeRow}>
                      <StatusBadge
                        label={item.analysis_mode === 'demonstration' ? 'Demo Mode' : 'Verified ML'}
                        tone={item.analysis_mode === 'demonstration' ? 'warning' : 'success'}
                      />
                      {item.is_saved ? (
                        <StatusBadge label="Saved" tone="success" style={styles.mlXs} />
                      ) : null}
                    </View>
                  </View>
                </View>

                <View style={styles.actions}>
                  <Pressable
                    onPress={() =>
                      navigation.navigate(ROUTES.CROP_DOCTOR_REPORT_DETAILS, { reportId: item.id })
                    }
                    style={styles.viewBtn}>
                    <Eye size={15} color={colors.primary} />
                    <Text style={styles.viewText}>View Report</Text>
                  </Pressable>
                  <Pressable onPress={() => confirmDelete(item)} style={styles.delBtn}>
                    <Trash2 size={15} color={colors.error} />
                    <Text style={styles.delText}>Delete</Text>
                  </Pressable>
                </View>
              </Card>
            )}
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.primary },
  body: { flex: 1, backgroundColor: colors.background },
  list: { padding: spacing.lg, flexGrow: 1, paddingBottom: spacing.xxxl },
  card: { marginBottom: spacing.md, padding: spacing.md },
  topRow: { flexDirection: 'row', alignItems: 'flex-start' },
  thumb: {
    width: 72,
    height: 72,
    borderRadius: radii.md,
    backgroundColor: colors.softGreen,
    marginRight: spacing.md,
  },
  flex: { flex: 1 },
  title: { ...typography.subtitle, color: colors.textPrimary },
  category: { ...typography.captionBold, color: colors.primary, marginTop: 2 },
  date: { ...typography.micro, color: colors.textSecondary, marginTop: 2 },
  badgeRow: { flexDirection: 'row', marginTop: spacing.xs + 2 },
  mlXs: { marginLeft: spacing.xs },
  actions: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    marginTop: spacing.md,
    paddingTop: spacing.sm,
  },
  viewBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.softGreen,
    paddingVertical: spacing.sm,
    borderRadius: radii.md,
    marginRight: spacing.xs,
  },
  viewText: { ...typography.captionBold, color: colors.primary, marginLeft: 6 },
  delBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.errorBg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.md,
    marginLeft: spacing.xs,
  },
  delText: { ...typography.captionBold, color: colors.error, marginLeft: 5 },
});

export default ScanHistory;
