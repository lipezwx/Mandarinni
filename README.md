# Mandarino

A floating pomodoro timer. The timer state machine is C++ (`native/timer.cc`, N-API, monotonic clock, no drift); Electron renders the UI.

## Run
```
npm install     # builds the C++ addon against Electron's headers
npm start
```
Needs a C++17 toolchain (Xcode CLT / Visual Studio Build Tools / build-essential) and Python for node-gyp.

## Notes
- Acrylic blur: Windows 11 `backgroundMaterial`, macOS vibrancy. Linux gets transparency only.
- Fonts (Instrument Serif, Manrope) load from Google Fonts. To go offline, download them into `src/fonts/` and swap in `@font-face`.
- Space starts or pauses. Pin button toggles always-on-top.
- Durations default to 25 / 5 / 15 min; call `core.configure(f, s, l)` in `main.js` to change them.
