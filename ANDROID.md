# Android testing

This project uses Capacitor to wrap the existing browser app without changing its Vue/import-map architecture.

## Prerequisites

Install Android Studio with:

- Android SDK
- Android SDK Platform
- Android SDK Build-Tools
- A JDK supported by the installed Android Gradle Plugin

## Open in Android Studio

```powershell
npm run android:sync
npm run android:open
```

In Android Studio, select an emulator or connected Android phone and press Run.

## Build an APK

```powershell
npm run android:build
```

The generated debug APK is placed under `android/app/build/outputs/apk/debug/`.

The app currently loads Vue and Tailwind from their existing HTTPS CDNs, so the test device needs internet access unless those dependencies are later bundled locally.
