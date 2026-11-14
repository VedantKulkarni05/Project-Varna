# Project Varna Agent Entry Point

Before making changes, read the [development guide](docs/contributing.md), [current status](docs/current-status.md), and relevant pages in the [documentation index](docs/README.md). The development guide contains the full project rules, commands, and review requirements.

- Before writing code, consult the exact [Expo SDK 54 documentation](https://docs.expo.dev/versions/v54.0.0/). Confirm the SDK version; a redirect to a newer SDK is not SDK 54 guidance. Use the official `expo/expo` repository's `sdk-54` documentation source when the hosted version redirects.
- This semester covers app polish and debugging. Preserve the mobile threshold `0.575`; model, gatekeeper, inference, and cloud feature improvements are deferred as detailed in the guide.
- Keep routes in `app/`, feature UI in `components/<feature>/`, and shared application logic in `src/`. Use NativeWind for static styling and React Native styles for dynamic/native API needs.
- Preserve owner isolation and local health-data privacy. Do not upload health data, expose credentials, or read `.env` contents.
