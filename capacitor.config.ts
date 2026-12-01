// Configuration Capacitor pour compiler LoveLink en APK Android natif
const config = {
  appId: 'app.lovelink.couple',
  appName: 'LoveLink',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  android: {
    allowMixedContent: false,
    backgroundColor: '#FAF8F6',
  },
};

export default config;
