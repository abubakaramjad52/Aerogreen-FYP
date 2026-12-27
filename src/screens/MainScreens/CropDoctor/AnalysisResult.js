import LeafReport from './LeafReport';
import {feedback} from '../../../utils/feedback';
import React, { useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BookmarkCheck, Camera, CheckCircle2, ShieldAlert } from 'lucide-react-native';
import { Button } from '../../../components/common/Button';
import { Card } from '../../../components/common/Card';
import { ScreenHeader } from '../../../components/common/ScreenHeader';
import { StatusBadge } from '../../../components/common/StatusBadge';
import { TextInputField } from '../../../components/common/TextInputField';
import { DiagnosisResultCard } from '../../../components/DiagnosisResultCard';
import { ROUTES } from '../../../constants/routes';
import { cropDoctorService } from '../../../services/cropDoctorService';
import { colors, radii, spacing, typography } from '../../../theme';
import { extractApiError, formatDateShort } from '../../../utils/formatters';

export function AnalysisResult({ navigation, route }) {
  const initialReport = route?.params?.report;
  const localImageUri = route?.params?.localImageUri || null;

  const [report, setReport] = useState(initialReport);
  const [notes, setNotes] = useState(initialReport?.user_notes || '');
  const [saving, setSaving] = useState(false);

  if (!report) {
    return (
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="Analysis Result" onBack={() => navigation.goBack()} dark />
        <View style={styles.center}>
          <Text style={styles.muted}>No analysis result provided.</Text>
        </View>
      </SafeAreaView>
    );
  }

  const imageSource = localImageUri
    ? { uri: localImageUri }
    : cropDoctorService.getPrivateImageSource(report.image_endpoint);

  async function handleSaveReport() {
    setSaving(true);
    try {
      const updated = await cropDoctorService.saveReport(report.id, notes || null);
      setReport(updated);
      feedback.success(
        'Report Saved',
        'Find it in Scan History.',
      );
    } catch (err) {
      feedback.error('Save Failed', extractApiError(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScreenHeader
        title="Plant Health Report"
        subtitle={formatDateShort(report.created_at)}
        onBack={() => navigation.goBack()}
        dark
      />

      <ScrollView style={styles.bodyScroll} contentContainerStyle={styles.scrollContent}>
        {imageSource ? (
          <View style={styles.photoCard}>
            <Image source={imageSource} style={styles.photo} resizeMode="contain" />
          </View>
        ) : null}

        {report.analysis_mode==='ml_model'?<LeafReport report={report} navigation={navigation} asset={route?.params?.retryAsset}/>:<>
        <DiagnosisResultCard report={report} />

        {/* Alternative Possible Conditions */}
        {(report.alternative_conditions || []).length > 0 ? (
          <Card style={styles.sectionCard}>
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

        {/* Visible Symptoms */}
        <Card style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Visible Symptoms</Text>
          {(report.visible_symptoms || []).map((item, idx) => (
            <Text key={idx} style={styles.bullet}>
              • {item}
            </Text>
          ))}
        </Card>

        {/* Possible Causes */}
        <Card style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Possible Causes</Text>
          {(report.possible_causes || []).map((item, idx) => (
            <Text key={idx} style={styles.bullet}>
              • {item}
            </Text>
          ))}
        </Card>

        {/* Recommended Next Steps */}
        <Card style={styles.sectionCard}>
          <View style={styles.rowCenter}>
            <CheckCircle2 size={17} color={colors.secondary} />
            <Text style={[styles.sectionTitle, styles.mlXs, { marginBottom: 0 }]}>
              Recommended Next Steps
            </Text>
          </View>
          <View style={styles.mtSm}>
            {(report.recommended_next_steps || []).map((item, idx) => (
              <Text key={idx} style={styles.bullet}>
                {idx + 1}. {item}
              </Text>
            ))}
          </View>
        </Card>

        {/* Preventive Guidance */}
        <Card style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Preventive Guidance</Text>
          {(report.preventive_guidance || []).map((item, idx) => (
            <Text key={idx} style={styles.bullet}>
              • {item}
            </Text>
          ))}
        </Card>

        {/* Method, Provenance & Disclaimer */}
        <Card style={styles.sectionCard}>
          <View style={styles.rowCenter}>
            <ShieldAlert size={16} color={colors.info} />
            <Text style={[styles.sectionTitle, styles.mlXs, { marginBottom: 0 }]}>
              Analysis Provenance
            </Text>
          </View>
          <Text style={styles.metaLine}>Timestamp: {report.created_at}</Text>
          <Text style={styles.metaLine}>Analysis Method: {report.analysis_method}</Text>
          <Text style={styles.metaLine}>Data Source: {report.data_source}</Text>
          {report.model_version ? (
            <Text style={styles.metaLine}>Engine Version: {report.model_version}</Text>
          ) : null}
          <Text style={styles.disclaimer}>{report.disclaimer}</Text>
        </Card>

        </>}
        {/* Save Report Card */}
        <Card style={styles.sectionCard}>
          <TextInputField
            label="Notes (optional)"
            value={notes}
            onChangeText={setNotes}
            multiline
            placeholder="Record field block, irrigation date, or follow-up reminder..."
          />
          <Button
            title={report.is_saved ? 'Update notes' : 'Save report'}
            onPress={handleSaveReport}
            loading={saving}
            icon={<BookmarkCheck size={17} color={colors.white} />}
          />
          {!(report.analysis_mode==='ml_model'&&report.condition_code==='unknown_condition')&&<Button
            title="Scan another leaf" 
            variant="outline"
            onPress={() => navigation.navigate(ROUTES.CROP_DOCTOR_HOME)}
            icon={<Camera size={16} color={colors.primary} />}
            style={styles.mtMd}
          />}
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.primary },
  bodyScroll: { flex: 1, backgroundColor: colors.background },
  scrollContent: { padding: spacing.lg, paddingBottom: spacing.xxxl },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
  muted: { ...typography.body, color: colors.textSecondary },
  photoCard: {
    height: 210,
    borderRadius: radii.xl,
    overflow: 'hidden',
    marginBottom: spacing.lg,
    backgroundColor: colors.deepPine,
  },
  photo: { width: '100%', height: '100%' },
  sectionCard: { marginBottom: spacing.lg },
  sectionTitle: { ...typography.h3, color: colors.primary, marginBottom: spacing.sm },
  rowCenter: { flexDirection: 'row', alignItems: 'center' },
  mlXs: { marginLeft: spacing.xs + 2 },
  mtSm: { marginTop: spacing.sm },
  mtMd: { marginTop: spacing.md },
  bullet: { ...typography.body, color: colors.textPrimary, marginBottom: spacing.xs + 2 },
  altRow: {
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  altTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  altName: { ...typography.subtitle, color: colors.textPrimary, flex: 1, marginRight: spacing.xs },
  altNote: { ...typography.caption, color: colors.textSecondary },
  metaLine: { ...typography.caption, color: colors.textSecondary, marginTop: 4 },
  disclaimer: {
    ...typography.micro,
    color: '#8B5E13',
    marginTop: spacing.sm,
    fontStyle: 'italic',
  },
});

export default AnalysisResult;
