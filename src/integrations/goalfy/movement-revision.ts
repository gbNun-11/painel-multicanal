// Compare absolute minute buckets to reject changes within the same minute.
export function isSameOrOlderMovement(
  latest: Date | null | undefined,
  incoming: Date,
): boolean {
  return latest != null &&
    Math.floor(latest.getTime() / 60_000) >= Math.floor(incoming.getTime() / 60_000);
}
