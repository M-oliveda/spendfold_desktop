import { useMutation, useQueryClient } from "@tanstack/react-query";

import { SETTINGS_QUERY_KEY } from "@/hooks/use-settings.ts";
import { unwrap } from "@/lib/ipc.ts";

import type {
  BackupImportInput,
  BackupInspectResult,
} from "@shared/schemas/backup.ts";
import type { ExportResult } from "@shared/schemas/paging.ts";
import type { SettingsUpdate, SettingsView } from "@shared/schemas/settings.ts";
import type { UseMutationResult } from "@tanstack/react-query";

/** `settings:update` (admins); the saved settings replace the cached ones. */
export function useUpdateSettings(): UseMutationResult<
  SettingsView,
  Error,
  SettingsUpdate
> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (patch) => unwrap(window.spendfold.settings.update(patch)),
    onSuccess: (settings) => {
      queryClient.setQueryData(SETTINGS_QUERY_KEY, settings);
    },
  });
}

/** `settings:openDataFolder`: the system's file manager shows the folder. */
export function useOpenDataFolder(): UseMutationResult<null, Error, void> {
  return useMutation({
    mutationFn: () => unwrap(window.spendfold.settings.openDataFolder()),
  });
}

/** `backup:export`: asks where, then writes the backup. */
export function useExportBackup(): UseMutationResult<
  ExportResult,
  Error,
  void
> {
  return useMutation({
    mutationFn: () => unwrap(window.spendfold.backup.export()),
  });
}

/** `backup:inspect`: asks for a backup, checks it and stages it. */
export function useInspectBackup(): UseMutationResult<
  BackupInspectResult,
  Error,
  void
> {
  return useMutation({
    mutationFn: () => unwrap(window.spendfold.backup.inspect()),
  });
}

/**
 * `backup:import`: replaces the data. On success main locks the session
 * (`session:locked` with the reason `import`), which shows the lock screen.
 */
export function useImportBackup(): UseMutationResult<
  null,
  Error,
  BackupImportInput
> {
  return useMutation({
    mutationFn: (input) => unwrap(window.spendfold.backup.import(input)),
  });
}

/** `backup:discard`: forgets a staged backup when the dialog closes. */
export function useDiscardBackup(): UseMutationResult<null, Error, string> {
  return useMutation({
    mutationFn: (token) => unwrap(window.spendfold.backup.discard({ token })),
  });
}
