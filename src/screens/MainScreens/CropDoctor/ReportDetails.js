import LeafReport from './LeafReport';
import {feedback} from '../../../utils/feedback';
import React, { useCallback, useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Trash2 } from 'lucide-react-native';
import { Pressable as PilotAction } from 'react-native';
import { Card } from '../../../components/common/Card';
import { ScreenHeader } from '../../../components/common/ScreenHeader';
import { ErrorState, LoadingState } from '../../../components/common/StateViews';
import { StatusBadge } from '../../../components/common/StatusBadge';
import { DiagnosisResultCard } from '../../../components/DiagnosisResultCard';
import { cropDoctorService } from '../../../services/cropDoctorService';
import { colors, radii, spacing, typography } from '../../../theme';
import { extractApiError, formatDateShort } from '../../../utils/formatters';

export function ReportDetails({ navigation, route }) {
  const { reportId } = route.params;
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await cropDoctorService.getReport(reportId);
      setReport(data);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load saved plant health report.'));
    } finally {
      setLoading(false);
    }
  }, [reportId]);

  useFocusEffect(
    useCallback(() => {
      loadReport();
    }, [loadReport]),
  );

  function handleDelete() {
    feedback.confirm(
      'Delete Report',
      'Permanently delete this plant health report and its stored scan image?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await cropDoctorService.deleteReport(reportId);
              feedback.success('Report deleted');
              navigation.goBack();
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
        title="Saved Report Details"
        subtitle={report ? formatDateShort(report.created_at) : 'Saved report'}
        onBack={() => navigation.goBack()}
        dark
      />

      <View style={styles.body}>
        {loading ? (
          <LoadingState message="Loading report from PostgreSQL..." />
        ) : error ? (
          <ErrorState message={error} onRetry={loadReport} />
        ) : report ? (
          <ScrollView contentContainerStyle={styles.scrollContent}>
            <View style={styles.photoCard}>
              <Image
                source={cropDoctorService.getPrivateImageSource(report.image_endpoint)}
                style={styles.photo}
                resizeMode="contain"
              />
            </View>

             {report.analysis_mode==='ml_model'?<LeafReport navigation={navigation} report={report}/>:<DiagnosisResultCard report={report}/>}

            {report.user_notes ? (
              <Card style={styles.card}>
                <Text style={styles.sectionTitle}>Farmer Field Notes</Text>
                <Text style={styles.bodyText}>{report.user_notes}</Text>
              </Card>
            ) : null}

            {report.analysis_mode!=='ml_model'&&<>
            {(report.alternative_conditions || []).length > 0 ? (
              <Card style={styles.card}>
                <Text style={styles.sectionTitle}>Alternative Possible Conditions</Text>
                {report.alternative_conditions.map((alt, idx) => (
                  <View key={idx} style={styles.altRow}>
                    <View style={styles.altTop}>
                      <Text style={styles.altName}>{alt.name}</Text>
                      <StatusBadge label={alt.category} tone="neutral" />
                    </View>
                    <Text style={styles.altNote}>{alt.note}</Text>
                  </View>
                ))}
              </Card>
            ) : null}

            <Card style={styles.card}>
              <Text style={styles.sectionTitle}>Visible Symptoms</Text>
              {(report.visible_symptoms || []).map((item, i) => (
                <Text key={i} style={styles.bullet}>
                  • {item}
                </Text>
              ))}
            </Card>

            <Card style={styles.card}>
              <Text style={styles.sectionTitle}>Possible Causes</Text>
              {(report.possible_causes || []).map((item, i) => (
                <Text key={i} style={styles.bullet}>
                  • {item}
                </Text>
              ))}
            </Card>

            <Card style={styles.card}>
              <Text style={styles.sectionTitle}>Recommended Next Steps</Text>
              {(report.recommended_next_steps || []).map((item, i) => (
                <Text key={i} style={styles.bullet}>
                  {i + 1}. {item}
                </Text>
              ))}
            </Card>

            <Card style={styles.card}>
              <Text style={styles.sectionTitle}>Preventive Guidance &amp; Source</Text>
              {(report.preventive_guidance || []).map((item, i) => (
                <Text key={i} style={styles.bullet}>
                  • {item}
                </Text>
              ))}
              <Text style={styles.meta}>Method: {report.analysis_method}</Text>
              <Text style={styles.meta}>Source: {report.data_source}</Text>
              <Text style={styles.disclaimer}>{report.disclaimer}</Text>
            </Card>

            </>}
            <PilotAction accessibilityRole="button" accessibilityLabel="Delete report" onPress={handleDelete}
             style={{alignSelf:'flex-end',width:44,height:44,alignItems:'center',justifyContent:'center',backgroundColor:colors.errorBg,borderRadius:14}}>
              <Trash2 size={19} color={colors.error}/>
            </PilotAction>
          </ScrollView>
        ) : null}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.primary },
  body: { flex: 1, backgroundColor: colors.background },
  scrollContent: { padding: spacing.lg, paddingBottom: spacing.xxxl },
  photoCard: {
    height: 210,
    borderRadius: radii.xl,
    overflow: 'hidden',
    marginBottom: spacing.lg,
    backgroundColor: colors.deepPine,
  },
  photo: { width: '100%', height: '100%' },
  card: { marginBottom: spacing.lg },
  sectionTitle: { ...typography.h3, color: colors.primary, marginBottom: spacing.sm },
  bodyText: { ...typography.body, color: colors.textPrimary },
  bullet: { ...typography.body, color: colors.textPrimary, marginBottom: spacing.xs + 2 },
  altRow: { paddingVertical: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border },
  altTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  altName: { ...typography.subtitle, color: colors.textPrimary, flex: 1, marginRight: spacing.xs },
  altNote: { ...typography.caption, color: colors.textSecondary },
  meta: { ...typography.caption, color: colors.textSecondary, marginTop: 6 },
  disclaimer: { ...typography.micro, color: '#8B5E13', fontStyle: 'italic', marginTop: 6 },
});

export default ReportDetails;
