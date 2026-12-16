# Hint Coach for Android (APK)

A small Android app (about 10 MB with the spoken hints) that holds the whole Hint Coach inside it.
Learners install it once, from a file, and it works with no internet at all. It has **no internet
permission**, so it cannot send anything anywhere.

## How it works

- `app/src/main/java/.../MainActivity.java` shows the web app in a WebView at a private address
  (`https://appassets.androidplatform.net/assets/app/`). It serves the files from the APK's `assets/app/` folder
  and refuses to open any other address.
- `scripts/make-android-assets.js` copies the web app into `assets/app/`. The 491 MB model, its 29 MB runtime and
  the `/eval` page are left out, so the two sentence exercises use the keyword check (the same as on any phone).
- The web app knows it is inside the Android app (`IN_APK` in `js/config.js`): no service worker, no install button.
- **Export session notes** hands the CSV to Android. It is saved to Downloads (Android 10 and newer) and the share
  sheet opens, so a facilitator can send it by WhatsApp, Bluetooth or e-mail.

## Build it yourself, no Android tools needed (GitHub Actions)

1. Make a release key once, on any PC with Java (**keep the file and its passwords safe: without the same key
   you can never update an installed copy**):

   ```
   keytool -genkeypair -v -keystore hintcoach-release.jks -alias hintcoach -keyalg RSA -keysize 2048 -validity 10000
   base64 -w0 hintcoach-release.jks
   ```

   (On Windows PowerShell: `[Convert]::ToBase64String([IO.File]::ReadAllBytes("hintcoach-release.jks"))`)
2. In the GitHub repo open Settings > Secrets and variables > Actions and add four secrets:
   `ANDROID_KEYSTORE_BASE64` (the base64 text), `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` (`hintcoach`),
   `ANDROID_KEY_PASSWORD`.
3. Open the Actions tab, choose **Android APK**, press **Run workflow**. When it finishes, download the
   `HintCoach-apk` artifact. It holds `HintCoach.apk` and its sha256.

With no secrets the workflow still runs, but names the file `HintCoach-TEST-debug-key.apk`. Do not give that one to learners.

## Build it on your own PC

Needs JDK 17 and the Android SDK (platform 35, build-tools 35.0.0).

```
node scripts/make-android-assets.js
cd android
./gradlew assembleRelease        # output: app/build/outputs/apk/release/app-release.apk
```

To sign with your key, set `KEYSTORE_FILE`, `KEYSTORE_PASSWORD`, `KEY_ALIAS` and `KEY_PASSWORD` first.
Rebuild and re-share the APK whenever the web app, packs or audio change.

## Give it to learners with no internet

1. Send `HintCoach.apk` to one phone (USB cable, Bluetooth, SHAREit or WhatsApp "document"). Check the sha256 if you can.
2. On the phone, open the file. Android asks to allow "Install unknown apps" for the app you opened it from. Allow it once.
3. Open **Hint Coach**. Phones can then pass the same file to each other.

## Limits

- Needs Android 7.0 or newer and a reasonably current **Android System WebView** (Chrome 86 or newer, updated through
  the Play Store or the phone's updates). A phone stuck on a very old WebView shows a blank or broken page.
- Not yet tested on a real phone. The web app was tested in a desktop browser pretending to be Android, and the APK
  was checked for size, permissions, signature and contents. Please test on one cheap phone before wider use.
- Learner notes live in memory only. If Android closes the app in the background, the notes are gone, so export first.
- Target SDK is 34. Google Play needs a newer target, which also needs layout changes for Android 15's edge-to-edge
  screens. Not needed for sharing the file directly.
- Play Protect may warn about an app from outside the Play Store. That is expected for a shared APK.
