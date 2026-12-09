import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.landminefinder.game',
  appName: 'LANDMINE FINDER',
  webDir: 'dist',
  android: {
    allowMixedContent: false,
    backgroundColor: '#0a0c07',
  },
  backgroundColor: '#0a0c07',
};

export default config;
