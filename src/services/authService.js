import apiClient from './apiClient';

export const authService = {
  async register(payload) {
    const { data } = await apiClient.post('/auth/register', payload);
    return data;
  },

  async login({ identifier, password, remember_me = true, device_info = 'AeroGreen Mobile' }) {
    const { data } = await apiClient.post('/auth/login', {
      identifier,
      password,
      remember_me,
      device_info,
    });
    return data;
  },

  async verifyOtp({ identifier, otp_code, purpose = 'account_verification' }) {
    const { data } = await apiClient.post('/auth/verify-otp', {
      identifier,
      otp_code,
      purpose,
    });
    return data;
  },

  async resendOtp({ identifier, purpose = 'account_verification' }) {
    const { data } = await apiClient.post('/auth/resend-otp', {
      identifier,
      purpose,
    });
    return data;
  },

  async forgotPassword(identifier) {
    const { data } = await apiClient.post('/auth/forgot-password', { identifier });
    return data;
  },

  async resetPassword({ identifier, recovery_code, new_password, confirm_password }) {
    const { data } = await apiClient.post('/auth/reset-password', {
      identifier,
      recovery_code,
      new_password,
      confirm_password,
    });
    return data;
  },

  async refresh(refresh_token) {
    const { data } = await apiClient.post('/auth/refresh', { refresh_token });
    return data;
  },

  async logout(refresh_token = null) {
    const { data } = await apiClient.post('/auth/logout', { refresh_token });
    return data;
  },

  async getMe() {
    const { data } = await apiClient.get('/auth/me');
    return data;
  },
};
