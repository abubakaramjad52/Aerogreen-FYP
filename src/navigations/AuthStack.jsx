import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { ROUTES } from '../constants/routes';
import ConsentScreen from '../screens/auth/ConsentScreen';
import ForgotPasswordScreen from '../screens/auth/ForgotPasswordScreen';
import LanguageSelectionScreen from '../screens/auth/LanguageSelectionScreen';
import LoginScreen from '../screens/auth/LoginScreen';
import OnboardingScreen from '../screens/auth/OnboardingScreen';
import OTPVerificationScreen from '../screens/auth/OTPVerificationScreen';
import ProfileSetupScreen from '../screens/auth/ProfileSetupScreen';
import ResetPasswordScreen from '../screens/auth/ResetPasswordScreen';
import SignupScreen from '../screens/auth/SignupScreen';
import WelcomeScreen from '../screens/auth/WelcomeScreen';

const Stack = createNativeStackNavigator();

export function AuthStack({ initialRouteName = ROUTES.ONBOARDING }) {
  return (
    <Stack.Navigator
      initialRouteName={initialRouteName}
      screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
      <Stack.Screen name={ROUTES.ONBOARDING} component={OnboardingScreen} />
      <Stack.Screen name={ROUTES.WELCOME} component={WelcomeScreen} />
      <Stack.Screen name={ROUTES.LOGIN} component={LoginScreen} />
      <Stack.Screen name={ROUTES.SIGNUP} component={SignupScreen} />
      <Stack.Screen name={ROUTES.OTP_VERIFICATION} component={OTPVerificationScreen} />
      <Stack.Screen name={ROUTES.FORGOT_PASSWORD} component={ForgotPasswordScreen} />
      <Stack.Screen name={ROUTES.RESET_PASSWORD} component={ResetPasswordScreen} />
      <Stack.Screen name={ROUTES.PROFILE_SETUP} component={ProfileSetupScreen} />
      <Stack.Screen name={ROUTES.LANGUAGE_SELECTION} component={LanguageSelectionScreen} />
      <Stack.Screen name={ROUTES.CONSENT} component={ConsentScreen} />
    </Stack.Navigator>
  );
}

export default AuthStack;


///Library/PostgreSQL/18/bin/pg_ctl -D backend/.pgdata -l backend/.pgdata/postgres.log -o "-p 5432 -k /tmp" start
// cd backend && .venv/bin/uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload