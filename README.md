# Mandarinni

A pomodoro timer built around a 3D mandarin (Three.js), with huge type and see-through layers. It comes in two versions that share one UI (`app/`) but have different features.

| | Web app (`web/`) | Desktop app (`desktop/`) |
|---|---|---|
| Timer core | JavaScript (`app/core.js`) | C++ N-API addon on a monotonic clock (`desktop/native/timer.cc`), JS fallback |
| Install | Open the page, or install it as a PWA (works offline) | Electron app for Windows, macOS and Linux |
| Only here | Ambient sound (rain, brown noise, warm hum, generated live), a written intention per session with a log and day streak, fullscreen focus, links that carry your durations (`?f=50&s=10&l=20`), completion chime | Tray icon with a live countdown and menu, mini orb mode, always on top, global shortcuts from any app, launch at login, settings and a 7-day chart saved to disk |

## Web
Live at **https://lipezwx.github.io/Mandarinni/** (deployed by `.github/workflows/pages.yml`).
Locally: `npm run web` and open http://localhost:5173/web/

Keys: `Space` start/pause · `R` reset · `S` skip · `1 2 3` phase · `A` sound · `F` fullscreen

## Desktop
```
npm install     # builds the C++ core against Electron's headers (falls back to JS if no toolchain)
npm start
npm run dist    # installer for your OS in dist/
```
The C++ build needs a C++17 toolchain (Visual Studio Build Tools / Xcode CLT / build-essential) and Python for node-gyp.

Global shortcuts: `Ctrl/Cmd+Alt+Space` start/pause · `Ctrl/Cmd+Alt+M` mini orb · `Ctrl/Cmd+Alt+K` skip. Double-click the orb to expand it.

## Layout
```
app/       shared UI, Three.js scene, JS core, styles
web/       web entry, PWA manifest, service worker, web-only features
desktop/   Electron main/preload/renderer, desktop-only features, C++ core
assets/    icons
```
