<p align="center"><a href="https://mandarinni.vercel.app/"><img src="assets/og.jpg" alt="Mandarinni: a free pomodoro timer with a 3D buddy that keeps you company" width="100%"></a></p>

<p align="center">
  <a href="https://mandarinni.vercel.app/"><b>Open Mandarinni</b></a> &nbsp;·&nbsp; <a href="#desktop-app">Desktop app</a> &nbsp;·&nbsp; <a href="#how-its-built">How it's built</a>
</p>

<p align="center"><sub>Free &nbsp;·&nbsp; No sign-up &nbsp;·&nbsp; Works offline &nbsp;·&nbsp; Open source (MIT)</sub></p>

<br>

Most timers sit in a tab and get ignored. Mandarinni gives yours a face: a small 3D mandarin that works next to you, keeps calm while you focus, relaxes on your breaks and cheers you on in the last minute. Press Enter and you're focusing.

## Why Mandarinni

- **A buddy, not just a clock.** The mandarin follows your cursor, blinks, nods while you type and reacts when you poke it. It's company for the hard part: starting.
- **One key to start.** No account, no setup. Press Enter for a 25-minute session, or pick 50/10 or 15/3.
- **Pick your buddy.** A mandarin, a tomato or a lemon, each with its own colours for the whole app.
- **Music built in.** Lofi radio or chill video game music, one key away.
- **Gentle by design.** No streaks to break, readable contrast, and it respects your reduced-motion setting.
- **Yours.** Your sessions stay in your browser. It installs as an app and works offline.

<p align="center"><img src="docs/screenshots/web-timer.jpg" alt="Focusing: the 3D mandarin above the countdown, a progress ring around it, and the intention for the session" width="100%"></p>

## Meet the mandarin (and friends)

It's the app icon as a glossy 3D figure, with a 1930s cartoon face. It reacts to almost everything you do, with a range of faces: winks, a raised brow, a smirk, a pout, a worried "aww", pride, shyness.

<p align="center"><img src="docs/screenshots/characters.jpg" alt="The three characters side by side with the same cartoon face: a curious mandarin, a laughing tomato and a winking lemon" width="100%"></p>

Choose the mandarin, the tomato or the lemon on the first screen, in settings or with `C`. It jumps, spins and lands as the other fruit, with the same face and the same reactions, and the accent colours of the app follow.

<p align="center"><img src="docs/demo.gif" alt="The mandarin follows the cursor, laughs when booped, gets grumpy when poked, stretches, sees spirals and hops when a session starts" width="400"></p>

| You | The mandarin |
|---|---|
| Move the cursor | Darts its eyes there first, then turns its head and lets the eyes settle back |
| Hover over it | Smiles and blushes |
| Keep staring at it | Gets shy, looks away and peeks back |
| Stroke it slowly | Closes its eyes happily, like being petted |
| Click its face, a cheek or the leaf | Giggles, blushes, or says "ow" and looks up at its leaf |
| Poke it again and again | Pouts and looks away |
| Grab and pull | Gasps, then stretches like Mario's face on the Mario 64 title screen (grab it again mid-wobble, too) |
| Fling it or shake the cursor | Sees spirals |
| Start focusing / take a break | Hops and puts on a determined face / sighs with relief |
| Pause, skip, reset | A lopsided "hm" / "really?" with one brow up / a worried "aww" |
| Open settings, save | Raises a brow or tilts its head / winks |
| Finish a session | Spins, chin up, beaming |
| Focus / break / last minute | Stays calm / relaxes / gets excited |
| Leave it alone | Peeks at the timer, glances over its shoulder, looks up at its leaf, thinks, hums; later yawns and nods off |

## Features

<p align="center"><img src="docs/screenshots/web-settings.jpg" alt="Settings open next to the tomato: a character picker, presets, a stepper for each phase, a full-cycle summary and background sounds" width="100%"></p>

- **Your rhythm:** presets or your own durations, with the full cycle shown before you save. Share it as a link (`?f=50&s=10&l=20`).
- **Intentions:** write what each session is for and keep a log of today.
- **Sound:** Lofi (24/7 streams) or VGM (mixes from [sloppyboy](https://www.youtube.com/@sloppyboyradio)), plus rain, brown noise or a warm hum that keep working offline. The player has a record that spins while it plays, with a slice of your character as its label, and folds into a small bar when you want it out of the way.
- **Company:** the end of settings shows how many people are online now and how many have used Mandarinni so far ([how they are counted](#the-user-counter)).
- **Focus mode:** fullscreen, and a soft chime when a session ends.

| | Web app | Desktop app |
|---|---|---|
| Get it | [Open it](https://mandarinni.vercel.app/), or install it from the browser | [Download](https://github.com/lipezwx/Mandarinni/releases/latest) for Windows and Linux, or [build it](#desktop-app) for macOS |
| Extras | Intentions log, background sounds, fullscreen, shareable rhythm link | Tray countdown, mini orb, always on top, global shortcuts, launch at login, 7-day chart |
| Timer | JavaScript | C++ core on a monotonic clock, JavaScript fallback |

### Keyboard

| Web | Desktop (from any app) | Action |
|---|---|---|
| `Space` | `Ctrl/Cmd+Alt+Space` | Start / pause |
| `S` | `Ctrl/Cmd+Alt+K` | Skip |
| `R` | | Reset |
| `1` `2` `3` | | Focus, short break, long break |
| `C` | | Next character |
| `L` / `V` | `Ctrl/Cmd+Alt+L` / `V` | Lofi / video game music |
| `A` | | Background sound |
| `F` | `Ctrl/Cmd+Alt+M` | Fullscreen / mini orb |

## Desktop app

**[Download the latest release](https://github.com/lipezwx/Mandarinni/releases/latest)**

- **Windows 10 and 11:** `mandarinni-setup-…-x64.exe`. If SmartScreen warns, choose *More info*, then *Run anyway*: the installer isn't signed yet.
- **Linux:** the `.AppImage` runs anywhere (`chmod +x` it first), the `.deb` is for Debian, Ubuntu and Mint. Both come for x64 and arm64.

Or build it yourself, on any system including macOS:

```
npm install     # builds the C++ timer core (falls back to JavaScript without a toolchain)
npm start
npm run dist    # installer for your OS in dist/
```

The C++ build needs a C++17 toolchain (Visual Studio Build Tools, Xcode Command Line Tools or build-essential) and Python for node-gyp. Double-click the mini orb to expand it.

To run the web app locally: `npm run web`, then open http://localhost:5173/web/

## How it's built

- **No build step.** Plain ES modules and [Three.js](https://threejs.org/), served as static files from Vercel. Every push to `main` goes live; every branch gets a preview link.
- **Cheap, glossy shading.** A matcap painted once at start-up holds the key light, the gloss and a warm rim, so each pixel is one texture read instead of real lights.
- **A face that lives on the surface.** The face is built from the icon's SVG paths as bevelled shapes and tapered tubes, stored as distances along the fruit plus a height. The vertex shader wraps them onto the curve, so pupils slide, brows lift and the mouth bends, shifts and turns along the surface: every part travels the same distance wherever it sits, and ink lines keep their pen width.
- **Stretch on the GPU.** Grab-and-stretch is two pull vectors with a soft falloff (a new grab can start while the last one still wobbles), with exact normals. Hover and grab hit-test the same pulled shape, so the point you grab stays under the cursor.
- **Motion with springs.** Solved exactly for each frame, so it moves the same at 30, 60, 120 or 240 Hz. The eyes lead and the head follows; blinks snap shut and ease open; hops crouch, then squash on landing.
- **One face, three bodies.** Each fruit is a short list of numbers (radii, pointed or dimpled poles, ribs, colours) that the vertex shader turns into a shape. The face is laid on whichever body is underneath, so changing character slides from one list to the other and every expression keeps working.
- **Light on the machine.** About 22k triangles, a capped pixel ratio, 30 fps when nothing moves, and nothing drawn while the tab is hidden.

```
app/       shared UI, Three.js scene, characters, music player, timer core, styles
web/       web entry, PWA manifest, service worker, web-only features
api/       the user counter (a Vercel Function)
desktop/   Electron app and the C++ timer core
assets/    icons, fonts, link preview
scripts/   icon generator (python3 scripts/make-icons.py)
```

### The user counter

The two numbers at the end of settings count web and desktop together. Each browser or desktop app makes up a random ID and sends only that: when you first touch the app, every two minutes while it's open, and when you close it. It doesn't keep names, IP addresses or anything about your sessions, and browsers that send Global Privacy Control or Do Not Track aren't counted. To keep the numbers honest, one network can add 30 new people a day; that tally is stored under a one-way code and deleted after a day.

[`api/users.mjs`](api/users.mjs) keeps the count in a Redis database. To turn it on, open the project on Vercel, go to **Storage**, create an **Upstash for Redis** database (the free plan is enough), connect it to the project and redeploy. Until then the numbers stay hidden and nothing else changes. Preview deployments keep a separate count.

## Credits and license

Code: MIT, see [LICENSE](LICENSE). Fonts (Sacramento, Caveat, Outfit) are self-hosted under the SIL Open Font License. Music plays through the official YouTube embed and belongs to its artists: [Lofi Girl](https://www.youtube.com/@LofiGirl), [Chillhop Music](https://www.youtube.com/@ChillhopMusic) and [sloppyboy](https://www.youtube.com/@sloppyboyradio). The player always shows the title and channel.
