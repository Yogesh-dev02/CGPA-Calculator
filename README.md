# Meet Me for Android

Open this folder in Android Studio. Use Gradle JDK 17 and install Android SDK Platform 35 when prompted. Sync, select a phone or emulator running Android 8.0 or later and press Run. On Windows you can also run gradlew.bat :app:assembleDebug with JAVA_HOME and the Android SDK configured.

The app displays https://yogesh-dev02.github.io/meet-me/ using Android System WebView. It uses the same Supabase backend as the website. Sign in separately on the device. Internet access is required. The Android file picker shows all files and the website checks media types. No storage or contact access is requested.

Debug builds are intended for testing. Use your own signing key for a store release. The Gradle wrapper is from Gradle 8.11.1, with its license included.
