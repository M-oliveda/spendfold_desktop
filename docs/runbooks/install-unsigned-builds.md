# Install an unsigned build

Spendfold's installers are not code-signed (a free project, D24 and ADR 0007), so Windows and macOS warn the first time you open one. This runbook explains how to check a download and allow it. It applies to every environment: releases (`vX.Y.Z`), release candidates (`vX.Y.Z-rc.N`) and the preview and development builds attached to CI runs.

## 1. Pick the file

| OS      | File                                                                        | Updates                                         |
| ------- | --------------------------------------------------------------------------- | ----------------------------------------------- |
| Windows | `spendfold-<version>-win-x64-setup.exe`                                     | Automatic, after you agree                      |
| macOS   | `spendfold-<version>-mac-arm64.dmg` (Apple Silicon), `-mac-x64.dmg` (Intel) | The app tells you and links to the release page |
| Linux   | `spendfold-<version>-linux-x86_64.AppImage` or `-linux-amd64.deb`           | Automatic for AppImage; a notice for `.deb`     |

Releases and release candidates are on the [Releases](https://github.com/M-oliveda/spendfold_desktop/releases) page. Preview and development builds are the `installers-<os>` artifacts of a CI run (the pull request comment links to them); an artifact downloads as a `.zip` that contains the installer.

Each environment installs beside the others with its own name and data folder: `Spendfold` (`Documents/Spendfold`), `Spendfold RC` (`Documents/Spendfold-rc`), `Spendfold Dev` (`Documents/Spendfold-dev`) and `Spendfold Preview` (`Documents/Spendfold-preview`).

## 2. Check the download (releases)

Every release has a `SHA256SUMS.txt`. Compare your file's hash with its line:

- **macOS and Linux:** `shasum -a 256 -c SHA256SUMS.txt --ignore-missing` (Linux also has `sha256sum -c SHA256SUMS.txt --ignore-missing`).
- **Windows (PowerShell):** `Get-FileHash .\spendfold-<version>-win-x64-setup.exe -Algorithm SHA256`, then compare it with the file's line.

Do not install a file whose hash does not match.

## 3. Allow it on your system

### Windows (SmartScreen)

1. Run the installer. If Windows shows **Windows protected your PC**, select **More info**, then **Run anyway**.
2. Choose **Anyone who uses this computer** (needs administrator rights) or **Only for me**.

### macOS (Gatekeeper)

1. Open the `.dmg` and drag **Spendfold** to **Applications**.
2. Open it once. macOS refuses because the developer cannot be verified.
3. Go to **System Settings → Privacy & Security**, find the message about Spendfold and select **Open Anyway**, then confirm.
4. If macOS instead says the app **is damaged and can't be opened**, the download's quarantine flag is the cause. After checking the hash, remove it: `xattr -dr com.apple.quarantine /Applications/Spendfold.app` (use the installed name, for example `Spendfold RC.app`).

macOS cannot update an unsigned app by itself: when a new version is out, Spendfold tells you and opens its release page; install it the same way.

### Linux

- **AppImage:** `chmod +x spendfold-<version>-linux-x86_64.AppImage`, then run it. Some distributions need FUSE 2 for AppImages (on Ubuntu 24.04: `sudo apt install libfuse2t64`).
- **`.deb`:** `sudo apt install ./spendfold-<version>-linux-amd64.deb`.

## Troubleshooting

- **The app does not start:** run it from a terminal to see its output, and look at the log in `<data folder>/logs/` (Help → "Open logs folder" once the app opens). The logs contain no passwords, keys, amounts or notes.
- **Updates never appear:** the update check runs at startup and needs to reach GitHub; preview and development builds never check, and the check can be turned off in Settings.
