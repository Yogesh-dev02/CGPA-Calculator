# Meet Me — Android app project

This folder packages the **existing** Meet Me website in `../meet-me` as an Android application with Capacitor. The website source and its Cloudflare Pages deployment are kept separate and are not replaced.

## Requirements

- Windows 11
- Node.js 20 or newer
- Android Studio (current stable) with Android SDK installed
- A physical Android phone or Android emulator

## Build the Android app

Run these commands in PowerShell from this folder:

```powershell
cd path\to\Yogesh-dev02.github.io\meet-me-android
npm install
npx cap add android
npx cap sync android
npx cap open android
```

Android Studio opens the native project. Let Gradle finish syncing, then choose **Build > Build Bundle(s) / APK(s) > Build APK(s)**. Android Studio will show the APK output location. For Play Store distribution, use **Build > Generate Signed Bundle / APK** and create a release Android App Bundle (AAB). Keep the signing key private and backed up.

## Important project layout

- `../meet-me/` is the current website/PWA and is used as Capacitor's web asset directory.
- `android/` is generated locally by `npx cap add android`; it is intentionally not committed as a prebuilt binary.
- Do not move or rename the `meet-me` folder without updating `webDir`.

## Cross-device installation

The current website already includes a web app manifest and standalone display settings. Users can install it directly without an APK:

- Android Chrome: menu (⋮) → **Install app** / **Add to Home screen**
- iPhone Safari: Share → **Add to Home Screen**
- Windows Edge/Chrome: browser install icon or menu → **Install Meet Me**

## Notes

- The Android app uses the same bundled website files, so web changes should be followed by `npx cap sync android` before rebuilding.
- Features that depend on online services still need internet access. This setup does not claim full offline support.
- iOS native packaging requires macOS and Xcode. The PWA remains installable on iPhone without a Mac.
- Before public release, test login, uploads, notifications, calls, camera/microphone permissions, and deep links on real devices. Confirm Android notification permission behavior and your production privacy policy.
