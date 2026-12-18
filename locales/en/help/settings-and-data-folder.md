Open **Settings** from the sidebar, the File menu, or with Ctrl+, (⌘, on a Mac).

## For everyone

- **Appearance**: the language and the theme. They apply to the whole app, the sign-in screen included. You can also change them from the View menu.
- **Password**: change your own password.
- **Data folder**: where your data lives. **Open data folder** shows it in your file manager.

## For administrators

The app settings apply to every account:

- **Currency**: the currency of every amount. It can change only while there are no expenses, because amounts are stored in its smallest unit.
- **Report title**: printed at the top of every printout and PDF.
- **Lock after inactivity**: on or off, from 1 to 120 minutes.
- **Check for updates at startup**: asks GitHub whether a newer version exists. It sends no data about you, and applies the next time Spendfold starts.

Choose **Save settings** to apply them. Backups are also here; see [Backup](help:backup).

## The data folder

The data folder is `Documents/Spendfold`. It holds:

- `spendfold.db`: your encrypted data and attachments.
- `keyring.json`: the locked keys that open it. Both files are needed; one without the other cannot be opened.
- `preferences.json`: language, theme and window size.
- `logs`: technical logs that never contain passwords, amounts or notes. The Help menu opens them.

Do not edit, move or rename these files while Spendfold is open. To move your data to another computer, use a [backup](help:backup).

## Updates

On Windows and Linux (AppImage), Spendfold downloads new versions in the background and installs them when you agree. On macOS and with the Linux .deb package, it tells you a new version exists and links to its download page.
