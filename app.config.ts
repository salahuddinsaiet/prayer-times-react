import 'dotenv/config';
import { ExpoConfig, ConfigContext } from 'expo/config';
import { execSync } from 'child_process';
import packageJson from './package.json';

const appVersion = packageJson.version;

let commitHash = 'unknown';
try {
  commitHash = execSync('git rev-parse --short HEAD').toString().trim();
} catch (_) {
  // EAS build environment may not have .git directory
}

const IS_DEV = process.env.APP_VARIANT === 'development';
// Internal testing build: same package as production, own name, never takes OTA updates.
const IS_INTERNAL = process.env.APP_VARIANT === 'internal';

const getAppName = () => {
  if (IS_DEV) return 'Reminder (Dev)';
  if (IS_INTERNAL) return 'Reminder (Tester)';
  return 'Reminder';
};

// Sent with each remote log row as `app_variant`, so internal and production logs can be told apart.
const getAppVariant = (): 'development' | 'internal' | 'production' => {
  if (IS_DEV) return 'development';
  if (IS_INTERNAL) return 'internal';
  return 'production';
};

const getBundleId = () => {
  if (IS_DEV) return 'com.salasaiet.reminder.dev';
  return 'com.salasaiet.reminder';
};

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: getAppName(),
  slug: 'reminder',
  version: appVersion,
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  scheme: 'reminder',
  userInterfaceStyle: 'automatic',
  newArchEnabled: true,
  ios: {
    supportsTablet: true,
    bundleIdentifier: getBundleId(),
    infoPlist: {
      ITSAppUsesNonExemptEncryption: false,
    },
  },
  web: {
    bundler: 'metro',
    output: 'static',
    favicon: './assets/images/favicon.png',
  },
  plugins: [
    'expo-router',
    [
      'expo-font',
      { fonts: ['./assets/fonts/Inter-Medium.ttf', './assets/fonts/Inter-SemiBold.ttf'] },
    ],
    [
      'expo-splash-screen',
      {
        backgroundColor: '#EEE2D6',
        image: './assets/images/splash-icon.png',
        // Fills the 288dp Android 12+ icon slot; the star's tips stay inside its 192dp visible circle.
        imageWidth: 288,
        dark: {
          image: './assets/images/splash-icon.png',
          backgroundColor: '#061837',
        },
      },
    ],
    'expo-background-task',
    [
      'expo-location',
      {
        locationWhenInUsePermission: 'Location is used to determine the Qibla direction.',
      },
    ],
    [
      'expo-notifications',
      {
        icon: './assets/images/notification-icon.png',
        color: '#0D7C5F',
      },
    ],
    './plugins/withExactAlarmPermission',
  ],
  experiments: {
    typedRoutes: true,
  },
  extra: {
    commitHash,
    appVariant: getAppVariant(),
    router: {
      origin: false,
    },
    eas: {
      projectId: '4f89f60c-f7fa-4e13-97c3-bb74260287e8',
    },
  },
  android: {
    package: getBundleId(),
    // Set by CI (build-android-local) to the minutes since 2026-01-01; local builds use the default 1.
    ...(process.env.ANDROID_VERSION_CODE && {
      versionCode: Number(process.env.ANDROID_VERSION_CODE),
    }),
    // Permissions pulled in by the Expo template and dependencies that this app
    // never uses. Shipping unused sensitive permissions risks Play rejection.
    blockedPermissions: [
      'android.permission.SYSTEM_ALERT_WINDOW',
      'android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.WRITE_EXTERNAL_STORAGE',
      'android.permission.ACTIVITY_RECOGNITION',
    ],
    adaptiveIcon: {
      foregroundImage: './assets/images/adaptive-icon.png',
      backgroundColor: '#08182f',
    },
  },
  owner: 'salasaiet',
  runtimeVersion: { policy: 'fingerprint' },
  updates: {
    url: 'https://u.expo.dev/4f89f60c-f7fa-4e13-97c3-bb74260287e8',
    // Production builds take updates from the production channel (eas update --branch production).
    ...(!IS_DEV && !IS_INTERNAL && { requestHeaders: { 'expo-channel-name': 'production' } }),
    ...(IS_INTERNAL && { enabled: false }),
  },
});
