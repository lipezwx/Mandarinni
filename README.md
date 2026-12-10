# Mandarinni

<p align="center"><img src="assets/icon-512.png" width="112" alt="Mandarinni app icon"></p>

<p align="center"><img src="docs/screenshots/web-welcome.jpg" alt="Mandarinni welcome screen: the 3D mandarin smiles above a handwritten hello" width="100%"></p>

A pomodoro timer with a living 3D mascot (Three.js): the app icon as a real 3D figure, like a glossy vinyl toy: a mandarin with a dimpled peel and a sculpted 1930s rubber-hose cartoon face (raised glossy pupils with a cartoon catchlight, brows and a smile made of tapered ink tubes, a hooked nose). Its motion follows classic animation rules: the eyes lead and the head follows with a little overshoot, the eyes make small jumps and tiny fixation movements like real eyes, it blinks on big changes of attention, blinks close into a lid line, hops crouch before they jump and squash on landing, and the leaf trails behind. Its face is expressive: the brows tilt (worried or cross), the smile bends all the way into a frown, a big smile pushes the cheeks up into the eyes, and the pupils widen when it is curious. It sits as big as the screen allows without covering the timer, turns well past three-quarter views, and reacts to what you do: it follows your cursor, leans back and goes cross-eyed when you come close, blushes when you hover, closes its eyes happily when you pet it with slow strokes, laughs when you boop its face, blushes when you poke a cheek, says "ow" when you flick the leaf, gets grumpy if you poke it too often, gasps when you grab it, squeezes its eyes shut when you stretch it (like Mario's face on the Mario 64 title screen), and sees spirals if you fling it or shake the cursor. It rolls its eyes when you scroll, nods along while you type, hops when a session starts, keeps you calm company while you focus, gets excited in the last minute, relaxes on breaks, says "oh" when you pause and waits with a "hm", glances away when you skip, startles on reset, tilts its head at the settings, spins and laughs when a session ends, bobs along to the music, and yawns and dozes off if you leave it alone. All of it sits on a plain dark backdrop with one soft warm field behind it; orange is kept for the mascot and the main buttons, and text meets WCAG AA contrast (most of it AAA). It comes in two versions that share one UI (`app/`) but have different features.

**[Open the web app](https://mandarinni.vercel.app/)** · or run the desktop app (below)

## Screenshots

<p align="center"><img src="docs/screenshots/web-timer.jpg" alt="Web app timer: the 3D mandarin above the countdown, a progress ring around it, and the intention for the session" width="100%"></p>
<p align="center"><sub>Focusing: the mandarin keeps you calm company while the ring fills, with your intention for the session at the bottom. Turn on Lofi or VGM (chill video game music mixes from sloppyboy) from the top bar.</sub></p>

<p align="center"><img src="docs/screenshots/web-settings.jpg" alt="Your rhythm panel: presets, steppers for each phase and a bar previewing one full cycle" width="100%"></p>
<p align="center"><sub>Your rhythm: pick a preset or step each phase, and see one full cycle laid out before you save.</sub></p>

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
| Both | Music: **Lofi** (`L`) plays a random 24/7 lofi live stream; **VGM** (`V`) plays chill video game music mixes from [sloppyboy](https://www.youtube.com/@sloppyboyradio), starting at a random video and shuffling. Scrolling credits, Shuffle and Stop | Same, plus tray menu items and `Ctrl/Cmd+Alt+L` / `Ctrl/Cmd+Alt+V` from any app |
| Only here | Background sound in settings (rain, brown noise, warm hum, generated live, also used when YouTube is unreachable), a written intention per session with a log and day streak, fullscreen focus, a Copy link button in settings that carries your durations (`?f=50&s=10&l=20`), completion chime | Tray icon with a live countdown and menu, mini orb mode, keep on top (switch in settings), global shortcuts from any app, launch at login, settings and a 7-day chart saved to disk |

## Music
VGM plays the uploads playlist of [sloppyboy](https://www.youtube.com/@sloppyboyradio) (chill video game music mixes) on shuffle, starting at a random video, so new uploads are picked up automatically. Lofi stations are 24/7 live streams by [Lofi Girl](https://www.youtube.com/@LofiGirl) and [Chillhop Music](https://www.youtube.com/@ChillhopMusic), played through the official YouTube embed. The music belongs to its artists and labels; the scrolling credits show the live title and channel. If a stream is offline, Mandarinni switches to another one. The station list is at the top of `app/lofi.js`.

## Type and icon
The welcome screen writes "hello" by hand, then olá, hola, bonjour, ciao and hallo, in Sacramento. Labels use Caveat, a casual hand, and the digits and buttons stay in Outfit so the timer is easy to read. All three are self-hosted under the SIL Open Font License in `assets/fonts/`. The app icon is the mandarin as a 1930s rubber-hose cartoon character: arched eyes, notched bean pupils resting on puffed cheeks, a hooked nose and a wide smile with flicked corners, on an iOS-style squircle. It and the tray icon are drawn in code: `python3 scripts/make-icons.py` writes `assets/icon.svg` and the PNGs (needs `rsvg-convert` or `pip install cairosvg`).

## Performance
The mascot is lit by a matcap: one small "studio" image painted once at start-up whose channels hold the soft key light, the glossy highlight and a warm rim, so every pixel costs one texture read instead of real lights and reflections. The face is ordinary meshes built once from the icon's paths (bevelled shapes and tubes laid on the curve of the fruit) and switched on and off, so no texture is ever redrawn. Grab-and-stretch runs in the vertex shader, with exact normals, and the face, stem and leaf follow the stretch there too. Glows are sprites instead of post-processing bloom. It caps the pixel ratio, drops to 30 fps while nothing is happening, and stops rendering when the window is hidden. The drifting background is two gradients moved with `transform` only.

## Web
Deployed on **Vercel**, connected to this repository: every push to `main` goes to production and every other branch or pull request gets its own preview link. `vercel.json` serves `app/`, `web/` and `assets/` as a static site with no install or build step, and `.vercelignore` keeps the desktop app and its C++ core out of the upload.
Locally: `npm run web` and open http://localhost:5173/web/

Keys: `Space` start/pause · `R` reset · `S` skip · `1 2 3` phase · `L` lofi radio · `V` VGM · `A` background sound · `F` fullscreen

## Desktop
```
npm install     # builds the C++ core against Electron's headers (falls back to JS if no toolchain)
npm start
npm run dist    # installer for your OS in dist/
```
The C++ build needs a C++17 toolchain (Visual Studio Build Tools / Xcode CLT / build-essential) and Python for node-gyp.

Global shortcuts: `Ctrl/Cmd+Alt+Space` start/pause · `Ctrl/Cmd+Alt+M` mini orb · `Ctrl/Cmd+Alt+K` skip · `Ctrl/Cmd+Alt+L` lofi radio · `Ctrl/Cmd+Alt+V` VGM. Double-click the orb to expand it.

## Layout
```
app/       shared UI, Three.js scene, JS core, styles
web/       web entry, PWA manifest, service worker, web-only features
desktop/   Electron main/preload/renderer, desktop-only features, C++ core
assets/    icons
```

## License
MIT, see [LICENSE](LICENSE). The fonts in `assets/fonts/` are under the SIL Open Font License.
