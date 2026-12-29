// AeroGreen FarmerDesk v1
import React, { useEffect, useState } from 'react';
import {DeskProvider} from '../components/SupportDesk';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { ROUTES } from '../constants/routes';
import { useAuth } from '../hooks/useAuth';
import { ONBOARDING_SEEN_KEY } from '../screens/auth/OnboardingScreen';
import SplashScreen from '../screens/auth/SplashScreen';
import { colors } from '../theme';
import AuthStack from './AuthStack';
import FeedbackHost from '../components/common/FeedbackHost';
import MainStack from './MainStack';

const navTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: colors.primary,
    background: colors.background,
    card: colors.surface,
    text: colors.textPrimary,
    border: colors.border,
  },
};

export default function RootNavigation() {
  const { user, isAuthenticated, isInitializing } = useAuth();
  const [onboardingChecked, setOnboardingChecked] = useState(false);
  const [hasSeenOnboarding, setHasSeenOnboarding] = useState(false);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(ONBOARDING_SEEN_KEY)
      .then(val => {
        if (active) {
          setHasSeenOnboarding(val === 'true');
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) {
          setOnboardingChecked(true);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  if (isInitializing || !onboardingChecked) {
    return <SplashScreen />;
  }

  // Single root NavigationContainer switches cleanly between authenticated and public stacks.
  return (
    <>
      <DeskProvider key={isAuthenticated?user?.id:'guest'}>{onChange=><NavigationContainer onStateChange={onChange} theme={navTheme}>
        {isAuthenticated ? (
          <MainStack />
        ) : (
          <AuthStack
            initialRouteName={
              hasSeenOnboarding ? ROUTES.LOGIN : ROUTES.ONBOARDING
            }
          />
        )}
      </NavigationContainer>}</DeskProvider>
      <FeedbackHost key={isAuthenticated ? 'signed-in' : 'public'} />
    </>
  );
}
