import type { ExpoConfig } from 'expo/config';

/**
 * Public config only. Secrets (Gemini, Sarvam, Google server keys, Supabase service role)
 * belong in backend/.env — never here.
 * Optional: GOOGLE_MAPS_ANDROID_API_KEY / GOOGLE_MAPS_IOS_API_KEY for native map SDKs in
 * development builds (Expo Go ships its own map configuration).
 */
const config: ExpoConfig = {
  name: 'LiveRoute',
  slug: 'liveroute',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  scheme: 'liveroute',
  userInterfaceStyle: 'light',
  backgroundColor: '#FAF9F6',
  ios: {
    supportsTablet: true,
    bundleIdentifier: 'com.liveroute.app',
  },
  android: {
    package: 'com.liveroute.app',
    adaptiveIcon: {
      backgroundColor: '#FAF9F6',
      foregroundImage: './assets/images/android-icon-foreground.png',
      backgroundImage: './assets/images/android-icon-background.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
  },
  web: {
    output: 'single',
    favicon: './assets/images/favicon.png',
    bundler: 'metro',
  },
  plugins: [
    'expo-router',
    [
      'expo-splash-screen',
      { backgroundColor: '#FAF9F6', image: './assets/images/splash-icon.png', imageWidth: 120 },
    ],
    [
      'expo-audio',
      { microphonePermission: 'LiveRoute uses the microphone so you can speak your address and directions.' },
    ],
    [
      'expo-location',
      { locationWhenInUsePermission: 'LiveRoute uses your location to place your doorstep pin and guide deliveries.' },
    ],
    [
      'react-native-maps',
      {
        androidGoogleMapsApiKey: process.env.GOOGLE_MAPS_ANDROID_API_KEY,
        iosGoogleMapsApiKey: process.env.GOOGLE_MAPS_IOS_API_KEY,
      },
    ],
    'expo-font',
  ],
  experiments: {
    typedRoutes: false,
    reactCompiler: true,
  },
};

export default config;
