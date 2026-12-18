# Help a user recover access or data

What to tell a user who cannot get into Spendfold or whose data folder is damaged. Spendfold has no server and no account reset: everything below happens on the user's own computer. **Never ask for the data folder, the database, a backup file, a password or a recovery key**, and never offer to open them (MASTERPLAN 4.5).

The in-app help covers the same steps for users: Help → Security and the recovery key, Backup, and Error codes. Every error shows its code (`SPF-xxxx`) with a link to its explanation.

## Forgotten password

| Situation                                          | What to do                                                                                                                                                              |
| -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| An editor or viewer forgot their password          | An administrator resets it in **Users** (row actions → Reset password). The user signs in with the temporary password and must choose a new one.                        |
| An administrator forgot their password             | On the sign-in screen, **Forgot your password?** → enter the username, the recovery key and a new password. Another administrator can also reset it in **Users**.       |
| The recovery key is lost, an admin can sign in     | Sign in as an administrator and create a new recovery key in **Users** (the old one stops working). Store it somewhere safe.                                            |
| Every admin password and the recovery key are lost | The data cannot be decrypted, by design (D16). Restore the last backup into a fresh data folder with an account the user remembers from that backup (see Backup below). |

Wrong passwords make the next attempt wait a few seconds (`SPF-3010`); that is the login delay, not a lockout.

## The data folder needs attention (`SPF-1006`)

The folder holds only one of `spendfold.db` and `keyring.json`. Spendfold never repairs or deletes anything on its own.

1. Quit Spendfold.
2. Look for the missing file: a sync tool, antivirus quarantine or an interrupted copy may have moved it. Put it back next to the other one and start Spendfold.
3. If it is gone, move the folder aside (rename it), start Spendfold to create a new one, and import the last backup.

## An import failed or was interrupted

Import keeps the replaced files as `spendfold.db.previous` and `keyring.json.previous` and writes `import-journal.json` while it swaps files (ADR 0010).

- A failed import puts the previous files back and signs the same account in again (`SPF-5005`). Nothing else to do.
- If Spendfold closed during the swap, the next start finds the journal and rolls back before opening anything.
- The `*.previous` files stay until the next import. Do not delete them by hand while a journal exists.

## Restore a backup

Settings → Backup → **Import backup…** (administrators only). It asks for the username and password of an active administrator **in the backup**, then replaces all current data with the backup's. A backup made by a newer Spendfold cannot be imported (`SPF-5003`): update Spendfold first.

## Moving to another computer

Export a backup, install Spendfold on the new computer, finish setup with any temporary account, and import the backup there. The backup's accounts and recovery key replace the temporary ones.

## Report a defect

If the steps above do not explain what happened, ask the user for the error code and the app version (Help → About), and for the log lines around the time (Help → Open Logs Folder). Logs contain no passwords, keys, amounts, notes or usernames. Open an issue with that, never with the data folder.
