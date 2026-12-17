import React, { createContext, useContext, useEffect, useState } from 'react';
import { I18nManager } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import en from '../localization/en.json';
import ur from '../localization/ur.json';

const LANGUAGE_STORAGE_KEY = '@aerogreen/language';
const TRANSLATIONS = { en, ur };

export const LanguageContext = createContext(null);

function resolveNestedKey(obj, path) {
  return path.split('.').reduce((acc, part) => (acc && acc[part] !== undefined ? acc[part] : null), obj);
}

export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState('en');

  useEffect(() => {
    AsyncStorage.getItem(LANGUAGE_STORAGE_KEY)
      .then(saved => {
        const activeLang = saved === 'ur' ? 'ur' : 'en';
        setLanguageState(activeLang);
        const shouldBeRtl = activeLang === 'ur';
        if (I18nManager.isRTL !== shouldBeRtl) {
          I18nManager.allowRTL(shouldBeRtl);
          I18nManager.forceRTL(shouldBeRtl);
        }
      })
      .catch(() => {});
  }, []);

  async function setLanguage(nextLang) {
    if (nextLang !== 'en' && nextLang !== 'ur') {
      return;
    }
    setLanguageState(nextLang);
    await AsyncStorage.setItem(LANGUAGE_STORAGE_KEY, nextLang).catch(() => {});
    const shouldBeRtl = nextLang === 'ur';
    if (I18nManager.isRTL !== shouldBeRtl) {
      I18nManager.allowRTL(shouldBeRtl);
      I18nManager.forceRTL(shouldBeRtl);
    }
  }

  function t(key, fallback = key) {
    const dict = TRANSLATIONS[language] || en;
    const found = resolveNestedKey(dict, key);
    if (found != null) {
      return found;
    }
    return resolveNestedKey(en, key) || fallback;
  }

  return (
    <LanguageContext.Provider
      value={{
        language,
        isRTL: language === 'ur',
        setLanguage,
        t,
      }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within LanguageProvider');
  }
  return ctx;
}
