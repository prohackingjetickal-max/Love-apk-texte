# Générer le fichier APK Android de LoveLink

L'environnement d'exécution cloud actuel est basé uniquement sur Node.js (sans Android SDK, JDK ni Gradle), il ne peut donc pas compiler un binaire `.apk` signé directement sur le serveur.

Deux solutions s'offrent à vous immédiatement :

## Option 1 : Installation directe sur Android (PWA — Sans compilation)
1. Ouvrez l'application LoveLink dans **Google Chrome** sur Android.
2. Appuyez sur le menu **App & Compte** puis sur **« Installer l’application maintenant »** (ou menu Chrome `⋮` → *Installer l’application*).
3. L'application s'installe avec son icône, fonctionne en plein écran sans barre d'adresse, prend en charge la vibration + sonnerie, les notifications et les appels audio/vidéo.

## Option 2 : Compiler le fichier `.apk` sans Android Studio (via GitHub Actions)
1. Poussez ce projet sur un dépôt GitHub.
2. Le workflow `.github/workflows/build-apk.yml` compile automatiquement l'APK Android avec toutes les permissions (micro, caméra, notifications, vibrations).
3. Téléchargez l'artefact `lovelink-android-apk` depuis l'onglet **Actions** de GitHub et placez le fichier dans `public/lovelink.apk` pour le partager directement depuis l'application.

## Option 3 : Compiler le fichier `public/lovelink.apk` en local (Capacitor)
1. Téléchargez le projet complet sur un poste équipé de **Node.js 20+**, **JDK 21** et **Android Studio / Android SDK**.
2. Lancez directement le script fourni (qui configure aussi les permissions Android automatiquement) :
   ```bash
   bash public/android-apk-kit/build-apk.sh
   ```
3. Le fichier compilé est automatiquement copié dans `public/lovelink.apk`.


