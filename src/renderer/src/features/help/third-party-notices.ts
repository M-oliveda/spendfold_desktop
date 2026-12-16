import type { INotice } from "@shared/notices.ts";

/**
 * Every package the app ships, sorted by name. This file is a placeholder:
 * the renderer build and its tests replace its content with the list read
 * from package-lock.json and node_modules (`thirdPartyNoticesPlugin` in
 * scripts/lib/notices.ts), so the list is never stale.
 */
export const THIRD_PARTY_NOTICES: readonly INotice[] = [];
