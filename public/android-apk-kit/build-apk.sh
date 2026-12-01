#!/usr/bin/env bash
set -euo pipefail

# Script automatisé pour compiler LoveLink en APK Android et le copier dans public/lovelink.apk
# Prérequis : Node.js 20+, JDK 21, Android SDK (ANDROID_HOME configuré)

echo "1/6 Installation des dépendances Capacitor..."
npm install --legacy-peer-deps
npm install --legacy-peer-deps --no-save @capacitor/core@^7 @capacitor/cli@^7 @capacitor/android@^7

echo "2/6 Compilation de l'application web..."
npm run build

echo "3/6 Création / synchronisation du projet Android..."
if [ ! -d "android" ]; then
  npx cap add android
fi
npx cap sync android

echo "4/6 Configuration des permissions Android (appels, micro, caméra, vibrations, notifications)..."
node --input-type=commonjs -e '
  const fs = require("fs");
  const p = "android/app/src/main/AndroidManifest.xml";
  let xml = fs.readFileSync(p, "utf8");
  const perms = [
    "android.permission.INTERNET",
    "android.permission.VIBRATE",
    "android.permission.POST_NOTIFICATIONS",
    "android.permission.RECORD_AUDIO",
    "android.permission.CAMERA",
    "android.permission.MODIFY_AUDIO_SETTINGS"
  ];
  for (const perm of perms) {
    if (!xml.includes(perm)) {
      xml = xml.replace("<application", `<uses-permission android:name="${perm}" />\n    <application`);
    }
  }
  fs.writeFileSync(p, xml);
'

echo "5/6 Compilation de l'APK Debug..."
(cd android && chmod +x gradlew && ./gradlew assembleDebug --no-daemon)

echo "6/6 Copie de l'APK dans public/lovelink.apk..."
mkdir -p public
cp android/app/build/outputs/apk/debug/app-debug.apk public/lovelink.apk

echo "Terminé ! Fichier prêt : public/lovelink.apk"
