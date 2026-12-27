import * as Keychain from 'react-native-keychain';

const AUTH_SERVICE_KEY = 'com.aerogreenfyp.auth.tokens';

// Authentication tokens are persisted exclusively in Android Keystore / iOS Keychain,
// never in unencrypted AsyncStorage.
export async function saveAuthTokens({
  accessToken,
  refreshToken,
  gardenOwner = null,
  rememberMe = true,
}) {
  const payload = JSON.stringify({
    accessToken,
    refreshToken,
    rememberMe,
    gardenOwner,
    savedAt: Date.now(),
  });
  await Keychain.setGenericPassword('aerogreen_session', payload, {
    service: AUTH_SERVICE_KEY,
    accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
}

export async function loadAuthTokens() {
  try {
    const creds = await Keychain.getGenericPassword({ service: AUTH_SERVICE_KEY });
    if (!creds || !creds.password) {
      return null;
    }
    const parsed = JSON.parse(creds.password);
    if (!parsed.accessToken || !parsed.refreshToken) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function clearAuthTokens() {
  try {
    await Keychain.resetGenericPassword({ service: AUTH_SERVICE_KEY });
  } catch {
    // Ignore reset errors if keychain entry does not exist
  }
}
