import { createHash } from "node:crypto";

import type { ProposalMovement } from "./proposal-movement-schema";

// The input is validated by Zod. Sort object keys to keep the fingerprint
// independent of JSON property ordering; preserve array order.
function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).filter(([, entry]) => entry !== undefined)
        .sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)
        .map(([key, entry]) => [key, canonical(entry)]),
    );
  }
  return value;
}

export function movementRevisionKey(input: ProposalMovement): string {
  const hash = createHash("sha256")
    .update(JSON.stringify(canonical(input)))
    .digest("hex");
  return input.integration.idempotencyKey + ":" + hash;
}

export function isOlderMovement(latest: Date | null | undefined, incoming: Date): boolean {
  return latest != null && latest.getTime() > incoming.getTime();
}
