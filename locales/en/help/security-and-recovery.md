Your data is stored in one encrypted file. Without a valid password or the recovery key, nobody can read it, not even with the file in hand.

## How it works

Spendfold encrypts the data with a random key. That key is stored only in a locked form, once for each account's password and once for the recovery key. Your password is never stored. Signing in unlocks the key in memory; locking closes the data and erases the key from memory.

## Locking

Spendfold locks itself:

- after a period without activity in its window (15 minutes unless an administrator changed it in Settings),
- when the computer sleeps or its screen locks,
- when you choose **Lock** (Ctrl+L, ⌘L on a Mac).

## Forgotten password

- **Not an administrator?** Ask an administrator to reset your password in **Users**.
- **An administrator?** On the sign-in screen, choose **Forgot your password?**, then enter the recovery key and your username to choose a new password.

## The recovery key

The recovery key is shown once, during setup. Keep it on paper or in a password manager, away from this computer. If it was lost or someone else saw it, an administrator can create a new one in **Users**; the old one stops working at once.

**If every password and the recovery key are lost, the data cannot be recovered by anyone.** Spendfold has no back door. Keep a recent [backup](help:backup) too; it opens with the passwords and recovery key that were valid when it was made.

## Good habits

- Use a long, unique password for each account.
- Lock Spendfold when you leave the computer.
- Keep the data folder off shared or public folders. Synced folders such as OneDrive or iCloud Drive work, but never open the same data from two computers at once.
