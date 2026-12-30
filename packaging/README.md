# Publishing Mandarinni

Everything here starts from a release. Publish one on GitHub with the version as the tag (`3.0.1`), and
`.github/workflows/desktop.yml` builds the Windows installer and the x64 and arm64 AppImages, debs, tarballs and
snaps, and attaches them. The same run keeps the store packages as artifacts (Actions, the run, *Artifacts* at the
bottom of the page).

| Store | Reaches | Cost | What you send |
|---|---|---|---|
| **Microsoft Store** | Windows 10 and 11 | Free for individuals | `microsoft-store` artifact (`.appx`) |
| **winget** | Windows, from the terminal | Free | `winget-manifests` artifact |
| **Snap Store** | Ubuntu's App Center, any distro with snapd | Free | Uploaded by the workflow, see below |
| **AUR** | Arch, Manjaro, EndeavourOS, CachyOS | Free | `packaging/aur/PKGBUILD` |
| **AppImage catalog** | AppImage store apps | Free | A one-line pull request |
| **Flathub** | GNOME Software, KDE Discover, Steam Deck | Free | A manifest written by hand, see below |

## Before each release

Bump `version` in `package.json` (and `npm install` to update the lock file), `pkgver` in the PKGBUILD, and add a
matching `<release>` entry at the top of `packaging/linux/io.github.lipezwx.Mandarinni.metainfo.xml`. The build stops
if the tag, `package.json` and that file disagree.

## Microsoft Store

Once:

1. Open an **individual** developer account from https://storedeveloper.microsoft.com with a personal Microsoft account.
   It is free; Microsoft checks an ID document and a selfie.
2. In Partner Center choose *New product, MSIX or PWA app* and reserve the name **Mandarinni**.
3. *Product identity* shows three values. Save them on GitHub (Settings, Secrets and variables, Actions, Variables) as
   `MSSTORE_IDENTITY_NAME`, `MSSTORE_PUBLISHER` and `MSSTORE_PUBLISHER_NAME`.

For each version, upload the `.appx` from the `microsoft-store` artifact under *Packages*. Microsoft signs it, hosts it
and updates people. When it asks why the app needs `runFullTrust`: *it is a desktop timer with a tray icon and global
shortcuts*.

## winget

On Windows, with the `winget-manifests` artifact unzipped:

```
winget install wingetcreate
winget validate --manifest .\winget-manifests
wingetcreate submit --prtitle "New package: lipezwx.Mandarinni version 3.0.1" .\winget-manifests
```

It signs in to GitHub and opens the pull request. Microsoft's bot then asks you to accept their contributor agreement,
once. Later versions: `wingetcreate update lipezwx.Mandarinni --version <v> --urls <installer url> --submit`.

## Snap Store


One-time setup:

1. Create an Ubuntu One account and log in at https://snapcraft.io.
2. On any machine with snapcraft: `snapcraft login`, then `snapcraft register mandarinni`. A person at Canonical reviews
   new names, so say what the app is.
3. `snapcraft export-login --snaps=mandarinni --channels=edge --acls=package_access,package_push,package_update,package_release creds.txt`
4. Add the contents of `creds.txt` as a repository secret named `SNAPCRAFT_STORE_CREDENTIALS`
   (GitHub, Settings, Secrets and variables, Actions), then delete the file.

Every release lands in `edge`. Install it with `sudo snap install mandarinni --edge`, check it,
then promote it to `stable` on https://snapcraft.io/mandarinni/releases. Add the screenshots from
`docs/screenshots/linux/` and the store listing on https://snapcraft.io/mandarinni/listing.

## AUR

One-time setup: an account on https://aur.archlinux.org with your SSH public key.

For each release, after the GitHub release exists:

```
git clone ssh://aur@aur.archlinux.org/mandarinni-bin.git aur-mandarinni-bin
cp packaging/aur/PKGBUILD aur-mandarinni-bin/
cd aur-mandarinni-bin
updpkgsums                      # from pacman-contrib: fills in the sha256 sums
makepkg -si                     # build and install it locally to test
namcap PKGBUILD *.pkg.tar.zst   # optional lint
makepkg --printsrcinfo > .SRCINFO
git add PKGBUILD .SRCINFO && git commit -m "Update to 3.0.1" && git push
```

Users install it with `yay -S mandarinni-bin` or `paru -S mandarinni-bin`.

## AppImage catalog

Once a release with an AppImage exists, fork https://github.com/AppImage/appimage.github.io,
add a file `data/Mandarinni` containing the line `https://github.com/lipezwx/Mandarinni`,
and open a pull request. Their CI downloads the AppImage and checks it.

## Flathub

Flathub's [generative AI policy](https://docs.flathub.org/docs/for-app-authors/requirements#generative-ai-policy)
says the manifest must not contain AI-generated or AI-assisted content, AI tools must not open
or write the submission pull request, its commits or replies, and AI-generated material in the
app or its packaging must be disclosed. So the manifest and the pull request are written by hand.

What this repository already provides for it:

- App ID `io.github.lipezwx.Mandarinni` (matches the GitHub repository, as Flathub requires).
- `packaging/linux/io.github.lipezwx.Mandarinni.desktop` and `.metainfo.xml` (validated in CI).
- Icons in `assets/` (`icon.svg`, `icon-512.png`) and screenshots taken on Linux in `docs/screenshots/linux/`.
- `package-lock.json`, which offline npm builds need.

Facts about the app that the manifest has to account for:

- Electron 45 app; `npm ci` builds an optional C++ timer core with node-gyp (it falls back to JavaScript).
- Needs the network for the YouTube music streams, audio output, and a display (X11 or Wayland).
- Shows a tray icon (StatusNotifierItem) and registers global shortcuts.
- Stores its settings in `~/.config/mandarinni`. Launch at login is hidden when `FLATPAK_ID` is set.

Official guides: https://docs.flathub.org/docs/for-app-authors/submission and
https://docs.flatpak.org/en/latest/electron.html
