# Postla Mobile (iOS & Android)

Native React Native + Expo Router mobile application for [Postla](https://usepostla.com).

## Features (Core MVP)

- **Authentication**: Email/password login with `expo-secure-store` JWT persistence and custom self-hosted server URL support.
- **Content Calendar**: Month grid and chronological list views, status badges, quick reschedule (`+1h` / `+24h`), and delete actions.
- **Channels**: Searchable list of connected social accounts with status indicators and browser OAuth channel linking.
- **Compose & Media**: Multi-channel post creation (`schedule`, `now`, `draft`), gallery image/video upload, media library picker, YouTube video title support, and native date/time picker.
- **Notifications & Settings**: In-app notifications feed, workspace switcher, dark/light/system theme toggle, and localization (TR/EN/ES/DE/FR/PT).
- **Special Days**: Country and custom special days marked on the calendar, a countdown banner with a "prepare a post" shortcut, and a settings screen for the country and your own days. The day list is read from `libraries/nestjs-libraries/src/special-days/special.days.ts`, shared with the web app (see `metro.config.js`).
- **Köpük AI agent**: Streaming chat with the device timezone sent along, so relative times are read correctly.
- **Email notifications & Support**: Toggles for success/failure/streak/special day emails, and an in-app support form.

## Local Development

```bash
cd mobile
npm start
```

- Scan the QR code with **Expo Go** on Android or iOS to preview immediately.
- Press `a` for Android emulator or `i` for iOS simulator (macOS).

## Building with EAS

1. Install EAS CLI if needed:
   ```bash
   npm install -g eas-cli
   eas login
   ```
2. Build an installable **Android APK** (`preview` profile):
   ```bash
   cd mobile
   eas build -p android --profile preview
   ```
3. Build production binaries for **Google Play** / **App Store**:
   ```bash
   eas build -p android --profile production
   eas build -p ios --profile production
   ```
