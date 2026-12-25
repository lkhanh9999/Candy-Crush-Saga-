import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.keongotsaga.game',
  appName: 'Kẹo Ngọt Saga',
  webDir: 'dist',
  backgroundColor: '#230E26',
  ios: {
    contentInset: 'never',
    preferredContentMode: 'mobile',
    backgroundColor: '#230E26',
    allowsLinkPreview: false,
    scrollEnabled: false,
  },
  server: {
    androidScheme: 'https',
    iosScheme: 'capacitor',
  },
};

export default config;
