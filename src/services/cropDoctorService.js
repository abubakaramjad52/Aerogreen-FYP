// AeroGreen Hybrid5E 01
// AeroGreen B0 opt-in v1
import apiClient, { getApiBaseOrigin, getCurrentAccessToken } from './apiClient';
import { normalizeUploadAsset } from '../utils/imageValidation';

export const cropDoctorService = {
  async b0Status() {
    const {data} = await apiClient.get('/crop-doctor/candidate-status');
    return data;
  },
  async analyzePlantImage({
    b0Test = false, hybridTest = false,
    imageAsset,
    plantType = null,
    affectedPart = null,
    symptomDescription = null,
    demoScenario = null,
    candidate = false,
    onUploadProgress = null,
  }) {
    const formData = new FormData();
    formData.append('image', normalizeUploadAsset(imageAsset));
    if (b0Test || hybridTest) {
      formData.append('engine', hybridTest ? 'hybrid5e' : 'b0');
      formData.append('single_leaf', 'true');
    }

    if (__DEV__ && candidate) {
      formData.append('model', 'candidate_01');
    }
    if (plantType && plantType.trim()) {
      formData.append('plant_type', plantType.trim());
    }
    if (affectedPart && affectedPart.trim()) {
      formData.append('affected_part', affectedPart.trim());
    }
    if (symptomDescription && symptomDescription.trim()) {
      formData.append('symptom_description', symptomDescription.trim());
    }
    if (demoScenario && demoScenario.trim()) {
      formData.append('demo_scenario', demoScenario.trim());
    }

    const { data } = await apiClient.post('/crop-doctor/analyze', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      timeout: 30000,
      onUploadProgress: progressEvent => {
        if (onUploadProgress && progressEvent.total) {
          const pct = Math.min(100, Math.round((progressEvent.loaded * 100) / progressEvent.total));
          onUploadProgress(pct);
        }
      },
    });
    return data;
  },

  async saveReport(reportId, userNotes = null) {
    const { data } = await apiClient.post('/crop-doctor/reports', {
      report_id: reportId,
      user_notes: userNotes,
    });
    return data;
  },

  async getHistory(savedOnly = false) {
    const { data } = await apiClient.get('/crop-doctor/history', {
      params: { saved_only: savedOnly },
    });
    return data;
  },

  async getReport(reportId) {
    const { data } = await apiClient.get(`/crop-doctor/reports/${reportId}`);
    return data;
  },

  async deleteReport(reportId) {
    const { data } = await apiClient.delete(`/crop-doctor/reports/${reportId}`);
    return data;
  },

  async getDiseases() {
    const { data } = await apiClient.get('/crop-doctor/diseases');
    return data;
  },

  async getDeficiencies() {
    const { data } = await apiClient.get('/crop-doctor/deficiencies');
    return data;
  },

  // Private uploaded images are never exposed publicly; attach the owner's Bearer token.
  getPrivateImageSource(imageEndpoint) {
    if (!imageEndpoint) {
      return null;
    }
    const token = getCurrentAccessToken();
    const origin = getApiBaseOrigin();
    const uri = imageEndpoint.startsWith('http') ? imageEndpoint : `${origin}${imageEndpoint}`;
    return {
      uri,
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    };
  },
};

export default cropDoctorService;
