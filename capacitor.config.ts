import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.bbcpos.app',
  appName: 'BBC POS',
  webDir: 'out',
  server: {
    url: 'https://pos.bigbrewcoffee.id',
    cleartext: true,
  },
  plugins: {
    BluetoothSerial: {
      // RPP02N thermal printer
    }
  },
  android: {
    buildOptions: {
      signingType: 'apksigner',
    }
  }
};

export default config;
