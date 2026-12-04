# Mandarinni

<p align="center"><img src="docs/screenshots/web-welcome.jpg" alt="Mandarinni welcome screen: a 3D mandarin above a giant Mandarinni wordmark" width="100%"></p>

A pomodoro timer built around a 3D mandarin (Three.js), with huge type, see-through layers and a tangerine-to-blood-orange glow that shifts colour with each phase. It comes in two versions that share one UI (`app/`) but have different features.

**[Open the web app](https://lipezwx.github.io/Mandarinni/)** · or run the desktop app (below)

## Screenshots

<p align="center"><img src="docs/screenshots/web-timer.jpg" alt="Web app timer: huge countdown over the rotating mandarin, progress halo, session intention field" width="100%"></p>
<p align="center"><sub>Web app: the countdown sits over the fruit while a glowing halo fills, and you write what the session is for.</sub></p>

<table>
  <tr>
    <td align="center" width="38%"><img src="docs/screenshots/desktop-timer.jpg" alt="Desktop app timer window" width="100%"><br><sub>Desktop window, always on top</sub></td>
    <td align="center" width="38%"><img src="docs/screenshots/desktop-settings.jpg" alt="Desktop settings with durations, launch at login and a 7-day chart" width="100%"><br><sub>Settings, launch at login and your week</sub></td>
    <td align="center" width="24%"><img src="docs/screenshots/desktop-mini.png" alt="Mini orb mode" width="100%"><br><sub>Mini orb</sub></td>
  </tr>
</table>

| | Web app (`web/`) | Desktop app (`desktop/`) |
|---|---|---|
| Timer core | JavaScript (`app/core.js`) | C++ N-API addon on a monotonic clock (`desktop/native/timer.cc`), JS fallback |
| Install | Open the page, or install it as a PWA (works offline) | Electron app for Windows, macOS and Linux |
| Only here | Ambient sound (rain, brown noise, warm hum, generated live), a written intention per session with a log and day streak, fullscreen focus, links that carry your durations (`?f=50&s=10&l=20`), completion chime | Tray icon with a live countdown and menu, mini orb mode, always on top, global shortcuts from any app, launch at login, settings and a 7-day chart saved to disk |

## Performance
The scene uses a standard material with a cheap fresnel rim and sprite glows instead of post-processing bloom, caps the pixel ratio, drops to 30 fps while the timer is paused, and stops rendering when the window is hidden. The drifting background is two gradients moved with `transform` only.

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
