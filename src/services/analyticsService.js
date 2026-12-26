import apiClient from './apiClient';

export const analyticsService = {
  async startAnalysisRun({ geometry, crop_conditions = null, parcel_id = null, parcel_version_id = null, allow_demo_fallback = true }) {
    const { data } = await apiClient.post('/analytics/runs', {
      geometry,
      crop_conditions,
      parcel_id,
      parcel_version_id,
      allow_demo_fallback,
      run_synchronously: false,
    });
    return data;
  },

  async getAnalysisRun(runId) {
    const { data } = await apiClient.get(`/analytics/runs/${runId}`);
    return data;
  },

  // Poll persistent analysis job until background geospatial processing completes or times out.
  async pollAnalysisRun(runId, { maxAttempts = 20, intervalMs = 1500, onUpdate } = {}) {
    let latest = null;
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      latest = await this.getAnalysisRun(runId);
      if (onUpdate) {
        onUpdate(latest);
      }
      if (!['queued', 'running'].includes(latest.status)) {
        return latest;
      }
      await new Promise(resolve => setTimeout(resolve, intervalMs));
    }
    return latest;
  },
};
