// Wraps app.json. Adds the AdMob + Firebase native config for Android builds only; iOS config is unchanged.
const base = require('./app.json').expo;

const ADMOB_ANDROID_APP_ID = 'ca-app-pub-1744216572388334~6620815758';
const ANDROID_VERSION_CODE = 3;
const ANDROID_VERSION_NAME = '1.2.0';

module.exports = () => {
  const iosBuild = process.env.EAS_BUILD_PLATFORM === 'ios';
  const config = { ...base };
  if (!iosBuild) {
    config.version = ANDROID_VERSION_NAME;
    config.plugins = [
      ...(base.plugins || []),
      ['react-native-google-mobile-ads', { androidAppId: ADMOB_ANDROID_APP_ID, delayAppMeasurementInit: true }],
      '@react-native-firebase/app',
    ];
    config.android = { ...base.android, versionCode: ANDROID_VERSION_CODE, googleServicesFile: './google-services.json' };
  }
  return config;
};
