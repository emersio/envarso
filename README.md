# Envarso

A local-first store for your `.env` files — capture, recall masked, hand back by clipboard or export. One
JSON file on disk; no cloud, no telemetry, no egress except an opt-in update check (off by default).

[Microsoft Store](https://apps.microsoft.com/detail/9NXMD8FFGQV1) · [Flatpak](https://envarso.com/#download) · [Homebrew](https://envarso.com/#download)

## Build

Prereqs — **Windows:** Rust (the default MSVC toolchain), Visual Studio Build Tools with the "Desktop
development with C++" workload, Node.js 22.22.2+ or 24.15+, WebView2. **Linux:** Rust, Node.js 22.22.2+ or 24.15+, and
`sudo apt install libwebkit2gtk-4.1-dev build-essential curl wget file libxdo-dev librsvg2-dev libssl-dev xdg-utils`.
**macOS:** Rust, the Xcode Command Line Tools, Node.js 22.22.2+ or 24.15+; the app needs macOS 14 on Apple Silicon.

```
npm ci
npm run dev      # tauri dev
npm run build    # Windows: envarso.exe · Linux: the AppImage · macOS: Envarso.app and a .dmg
```

### Checks

```
npm test                       # the webview's tests
cargo fmt --check --manifest-path src-tauri/Cargo.toml
cd src-tauri && cargo test     # includes every IPC command end to end
node tools/check-contract.mjs  # the webview and the core agree on commands, arguments and events
node tools/check-notices.mjs   # every library in the lockfiles is credited
```

The third-party notices in `THIRD_PARTY_NOTICES.txt` are regenerated with `node tools/notices.mjs`, which
needs [cargo-about](https://github.com/EmbarkStudios/cargo-about), when `src-tauri/Cargo.lock` or `package-lock.json` changes;
`node tools/check-notices.mjs` fails on a library it neither credits nor lists as not built.

### Packages

After a Windows build, `tools/package-msix.ps1` packages the MSIX for the Microsoft Store. The Flatpak is built
with flatpak-builder from `flatpak/`; [flatpak/README.md](flatpak/README.md) covers building, running and linting
it locally.

The downloads are portable: the Windows exe and the AppImage keep the store and `config.json` in an
`Envarso Data` folder beside themselves, so the library moves with the folder. The Microsoft Store build uses
`%APPDATA%\com.envarso\`, the Flatpak `~/.var/app/com.envarso.envarso/data/`, and dev
builds the app's data folder (`%APPDATA%\com.envarso\`,
`~/.local/share/com.envarso/` on Linux, or `~/Library/Application Support/com.envarso/` on macOS, where release
builds use it too).
`ENVARSO_STORE_PATH` overrides it; `ENVARSO_DEMO=1` seeds sample projects. Serving `ui/` from
any static server opens the UI in a plain browser against canned responses (`ui/js/mock.js`).

The app version lives only in `package.json`: `tauri.conf.json` points Tauri at it, and the release workflows
read it from there. `npm version X.Y.Z --no-git-tag-version` bumps it, with `package-lock.json`.
Each release needs a matching `<release>` entry in the Flatpak metainfo.
`src-tauri/icons/` keeps just the icons the bundles use. `npx tauri icon <source.png>` regenerates the full set
(including iOS and Android files this project doesn't ship); commit only the ones `tauri.conf.json`
lists, plus `icon.png`. The MSIX tiles live separately in `Assets/`.

## Distribution

- **Windows:** `Envarso_x.y.z_x64.exe` on [GitHub Releases](https://github.com/emersio/envarso/releases/latest),
  portable, with no installer.
- **Linux AppImage:** `Envarso_x.y.z_amd64.AppImage` on GitHub Releases, portable. Make it executable
  (`chmod +x`) and run it.
- To update either one, save the new file into the same folder; it picks up the same `Envarso Data`, and the old
  file can be deleted.
- **Microsoft Store:** [Envarso on the Microsoft Store](https://apps.microsoft.com/detail/9NXMD8FFGQV1), which keeps
  it updated.
- **Flatpak:** `flatpak install --user https://emersio.github.io/packages/flatpak/envarso.flatpakref`
  installs from the signed repository in
  [emersio/emersio.github.io](https://github.com/emersio/emersio.github.io), so `flatpak update` and
  software centers pick up each release. `Envarso_x.y.z_x86_64.flatpak` on GitHub Releases
  installs the same app from a file, without updates.
- **macOS:** `brew install --cask emersio/tap/envarso`, for Apple Silicon Macs on macOS 14 or later. `brew upgrade`
  installs new versions. The app is signed ad hoc and not notarized; the cask in
  [emersio/homebrew-tap](https://github.com/emersio/homebrew-tap) clears its quarantine flag so macOS opens it.

The pull request that raises the version builds all five: `windows.yml` the exe and the Store package, `appimage.yml`
the AppImage, `flatpak.yml` the Flatpak, and `macos.yml` the macOS app, which it signs ad hoc. Each also opens what it
built. A version tag then runs `.github/workflows/publish.yml`, which publishes the exe, the AppImage and the Flatpak
bundle built from the same code, adds the macOS app as `Envarso_x.y.z_macos.zip`, and updates the cask.

## Layout

`ui/` is the no-build frontend and `src-tauri/` the Rust core. [ARCHITECTURE.md](ARCHITECTURE.md) maps every
module, follows a request from the webview to disk, and names the rules the code keeps.

## License

MIT — see [LICENSE](LICENSE). The libraries built into the app are credited in
[THIRD_PARTY_NOTICES.txt](THIRD_PARTY_NOTICES.txt).
