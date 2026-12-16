A backup is one file that holds all your records, attachments and accounts, still encrypted. Spendfold does not make backups on its own, so export one regularly and keep copies somewhere other than this computer, such as an external drive.

Only administrators can export and import backups, from **Settings → Backup**.

## Exporting

1. Choose **Export backup…**.
2. Choose where to save the file. It is named like `Spendfold-backup-2026-12-31.spendfold`.
3. Wait until Spendfold says the backup was saved. Large data with many attachments can take a while.

The backup opens only with a password or the recovery key that was valid when it was made. A backup must be smaller than 4 GiB.

## Importing

Importing **replaces all current data** with the backup's: records, attachments and accounts.

1. Choose **Import backup…** and pick the `.spendfold` file.
2. Spendfold checks it and shows when it was made, by which version, and its size.
3. Enter the username and password of an **active administrator in the backup**, as they were when it was made.
4. Choose **Replace data with backup**.

Spendfold checks the whole backup before touching your data. If anything fails, it puts your previous data back and nothing changes. After an import, Spendfold locks; sign in with an account from the backup.

The files that were replaced stay in the data folder with names ending in `.previous` until the next import. Do not delete or rename files there unless you know what you are doing.

## When an import is refused

The message gives a code: [SPF-5001](help:error-codes/SPF-5001) (not a backup), [SPF-5002](help:error-codes/SPF-5002) (damaged), [SPF-5003](help:error-codes/SPF-5003) (made by a newer version) or [SPF-5008](help:error-codes/SPF-5008) (not an administrator of the backup). See [Error codes](help:error-codes) for what to do.
