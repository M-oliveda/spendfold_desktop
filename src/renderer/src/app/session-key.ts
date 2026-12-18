/**
 * The TanStack Query key of the session's state. Its own module, so that
 * app-wide hooks (preferences) can read the session without importing the
 * auth feature, which imports them.
 */
export const SESSION_QUERY_KEY = ["session"] as const;
