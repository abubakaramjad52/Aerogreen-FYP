import { Platform } from 'react-native';

const fontFamily = Platform.select({
  ios: 'System',
  android: 'sans-serif',
  default: 'System',
});

export const typography = {
  h1: { fontFamily, fontSize: 24, fontWeight: '700', lineHeight: 31 },
  h2: { fontFamily, fontSize: 20, fontWeight: '700', lineHeight: 26 },
  h3: { fontFamily, fontSize: 17, fontWeight: '600', lineHeight: 23 },
  subtitle: { fontFamily, fontSize: 15, fontWeight: '600', lineHeight: 21 },
  body: { fontFamily, fontSize: 14, fontWeight: '400', lineHeight: 20 },
  bodyMedium: { fontFamily, fontSize: 14, fontWeight: '500', lineHeight: 20 },
  caption: { fontFamily, fontSize: 12, fontWeight: '400', lineHeight: 17 },
  captionBold: { fontFamily, fontSize: 12, fontWeight: '600', lineHeight: 17 },
  micro: { fontFamily, fontSize: 11, fontWeight: '500', lineHeight: 15 },
};
