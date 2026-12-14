# Publishing Mandarinni on Linux

Everything here starts from a tagged release. Pushing a tag like `v3.0.0` runs
`.github/workflows/linux.yml`, which builds x64 and arm64 AppImages, debs, tarballs
and snaps, publishes them as a GitHub release and, once the Snap Store secret is set,
uploads the snaps to the Snap Store `edge` channel.

## Cutting a release

1. Bump `version` in `package.json` and add a matching `<release>` entry at the top of
   `packaging/linux/io.github.lipezwx.Mandarinni.metainfo.xml` (the build fails if they disagree).
2. Commit, then `git tag v3.0.0 && git push origin v3.0.0`.

## Snap Store (Ubuntu, and anyone with snapd)

One-time setup:

1. Create an Ubuntu One account and log in at https://snapcraft.io.
2. On any machine with snapcraft: `snapcraft login`, then `snapcraft register mandarinni`.
3. `snapcraft export-login --snaps=mandarinni --channels=edge --acls=package_access,package_push,package_update,package_release creds.txt`
4. Add the contents of `creds.txt` as a repository secret named `SNAPCRAFT_STORE_CREDENTIALS`
   (GitHub, Settings, Secrets and variables, Actions), then delete the file.

Every release lands in `edge`. Install it with `sudo snap install mandarinni --edge`, check it,
then promote it to `stable` on https://snapcraft.io/mandarinni/releases. Add the screenshots from
`docs/screenshots/linux/` and the store listing on https://snapcraft.io/mandarinni/listing.

## AUR (Arch, Manjaro, EndeavourOS, CachyOS)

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
git add PKGBUILD .SRCINFO && git commit -m "Update to 3.0.0" && git push
```

Users install it with `yay -S mandarinni-bin` or `paru -S mandarinni-bin`.

## AppImage catalog (AppImageHub)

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

- Electron 33 app; `npm ci` builds an optional C++ timer core with node-gyp (it falls back to JavaScript).
- Needs the network for the YouTube music streams, audio output, and a display (X11 or Wayland).
- Shows a tray icon (StatusNotifierItem) and registers global shortcuts.
- Stores its settings in `~/.config/mandarinni`. Launch at login is hidden when `FLATPAK_ID` is set.

Official guides: https://docs.flathub.org/docs/for-app-authors/submission and
https://docs.flatpak.org/en/latest/electron.html
