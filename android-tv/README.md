# DailyHub for Android

One Android package serves both Android TV / Google TV and Android phones / tablets.

- Minimum Android version: Android 6.0 (API 23).
- TV devices: landscape dashboard, immersive full-screen mode, remote-control navigation.
- Phones and tablets: sensor orientation, touch interaction, normal system bars and safe-area insets.
- Dashboard data and visual design are loaded from the official DailyHub site.
- App version: 1.1.0 (versionCode 3).

## Build locally

From this directory, with JDK 17 and Android SDK 35 installed:

```powershell
gradle --no-daemon test lintDebug assembleDebug assembleRelease
```

The debug APK is for testing. The release APK is unsigned until the permanent signing key is configured.

## One-time release signing

1. Run `.\\create-signing-key.ps1` in PowerShell. It creates `dailyhub-release.jks` and copies its Base64 representation to the clipboard.
2. In GitHub, open **Settings → Secrets and variables → Actions** for this repository.
3. Add these repository secrets:
   - `ANDROID_KEYSTORE_BASE64`: the clipboard contents.
   - `ANDROID_KEYSTORE_PASSWORD`: the keystore password.
   - `ANDROID_KEY_ALIAS`: `dailyhub`.
   - `ANDROID_KEY_PASSWORD`: the key password.
4. Keep the JKS file and passwords in a secure backup. Never commit them. The signing key must remain the same for every future APK update.

After signing is configured, run **Build and verify DailyHub for Android** from GitHub Actions. Set `publish_release` to true only when you want the checked, signed APK published as GitHub Release `v1.1.0`.

## In-app updates

The app checks the latest GitHub Release on startup and at 24-hour intervals. When a newer signed APK is available, it asks before downloading. Android then shows its own installation confirmation. Updates are never installed silently.

A release must include the asset named `DailyHub-Android.apk`; the release workflow creates that exact asset name.
