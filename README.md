# Project-Varna

<p align="center">
  <img src="./assets/logo/Banner.png" alt="Project Logo" >
</p>

Project Varna is an early-stage, fairness-aware smartphone application for early skin cancer risk assessment. This project is just getting started — the app, model, and pipeline described below are the current plan, not a finished product.

## Tech Stack
 
- **Frontend:** React Native (Expo), Expo Router, NativeWind (Tailwind for React Native)
- **ML (planned):** On-device model, trained separately and dropped into the app later
- **Backend (planned):** Node.js, Express, MongoDB, Clerk for authentication

## Frontend Setup
 
This covers running the app UI only — no ML model or backend required yet.
 
**Prerequisites:**
- Node.js installed
- Expo CLI (installed automatically via `npx`)
- Expo Go app on your phone, or an Android/iOS emulator
**Steps:**
 
```bash
# install dependencies
npm install
 
# start the dev server
npx expo start
```
 
Then either:
- Scan the QR code with the Expo Go app on your phone, or
- Press `a` for Android emulator, or `i` for iOS simulator
If you've recently changed any styling or config files, do a clean restart instead:
 
```bash
npx expo start 
        OR
npx expo start --tunnel
```
 
