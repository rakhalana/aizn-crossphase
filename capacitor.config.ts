import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.aizn.crossphase',
  appName: 'Aizn Zero: Crossphase',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  android: {
    backgroundColor: '#0C1017',
  },
  ios: {
    backgroundColor: '#0C1017',
    contentInset: 'always',
  },
};

export default config;
