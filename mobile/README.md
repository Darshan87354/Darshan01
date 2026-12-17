# NudgeShield Mobile App (Android & iOS)

Cross-platform React Native (Expo SDK 51) mobile client for **Android** and **iOS**, connecting directly to the NudgeShield REST API.

## Features
- **Secure Token Storage**: Persists JWT authentication tokens using `expo-secure-store` (iOS Keychain / Android Keystore).
- **Live URL Scanner & Deep Linking**: Supports `nudgeshield://scan?url=<target>` intent filters on Android & iOS.
- **4-Category & 13-Category Threat Telemetry**: Displays risk scores, real-time warning alerts, DOM locations, consumer mitigation tips, and price comparisons.
- **Audit History**: Synchronized scan history pulled directly from the user's scoped backend account.

## Running Locally

```bash
cd mobile
npm install
```

### Android Emulator
```bash
npx expo start --android
```
*(Uses `http://10.0.2.2:5000/api` by default to reach the local Flask server.)*

### iOS Simulator (macOS)
```bash
npx expo start --ios
```
*(Uses `http://localhost:5000/api` by default.)*

## Building Production Binaries (EAS)
```bash
npm install -g eas-cli
eas build --platform android --profile production
eas build --platform ios --profile production
```
