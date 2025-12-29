import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.multischool.game',
  appName: 'Multi School Game',
  webDir: 'dist/application-multi-school/browser',
  server: {
    androidScheme: 'https'
  }
};

export default config;
