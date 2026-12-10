export const ONLINE_WINDOW_MS = 3 * 60 * 1000;

export function isUserOnline(
  showOnlineStatus: boolean | null | undefined,
  lastActiveAt: Date | string | null | undefined
): boolean {
  if (showOnlineStatus === false || !lastActiveAt) return false;
  const ts = typeof lastActiveAt === "string" ? new Date(lastActiveAt).getTime() : lastActiveAt.getTime();
  if (Number.isNaN(ts)) return false;
  return Date.now() - ts <= ONLINE_WINDOW_MS;
}
