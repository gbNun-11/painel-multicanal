// Compare absolute minute buckets to reject changes within the same minute.
export function isSameOrOlderMovement(
  latest: Date | null | undefined,
  incoming: Date,
): boolean {
  return latest != null &&
    Math.floor(latest.getTime() / 60_000) >= Math.floor(incoming.getTime() / 60_000);
}

export interface RecordedMovement {
  stageName: string;
  proposalNumber: string | null;
  occurredAt: Date;
}

export interface RecordedStatusHistory {
  origin: string | null;
  toStatus: string;
  occurredAt: Date;
}

// The webhook has minute precision. Allow only forward, status-only
// transitions for the same proposal when timestamps share a minute.
export function canAdvanceWithinMinute(
  previous: RecordedMovement,
  incoming: RecordedMovement,
): boolean {
  if (
    previous.proposalNumber === null ||
    previous.proposalNumber !== incoming.proposalNumber ||
    Math.floor(previous.occurredAt.getTime() / 60_000) !==
      Math.floor(incoming.occurredAt.getTime() / 60_000) ||
    previous.occurredAt.getTime() > incoming.occurredAt.getTime()
  ) {
    return false;
  }

  if (incoming.stageName === "issuance_pending") {
    return previous.stageName === "data_proposal";
  }
  if (
    incoming.stageName === "proposal_canceled" ||
    incoming.stageName === "proposal_refused"
  ) {
    return previous.stageName === "data_proposal" ||
      previous.stageName === "issuance_pending";
  }
  return false;
}

export function hasMovementOrderConflict(
  previous: readonly RecordedMovement[],
  incoming: RecordedMovement,
): boolean {
  return previous.some(
    (movement) =>
      isSameOrOlderMovement(movement.occurredAt, incoming.occurredAt) &&
      !canAdvanceWithinMinute(movement, incoming),
  );
}

const statusForStage = (stageName: string): string | null => {
  if (stageName === "data_proposal") return "aguardando_apolice";
  if (stageName === "issuance_pending") return "pendencia_na_emissao";
  return null;
};

// A tied history entry must be backed by an already-processed permissible
// Goalfy event. Never bypass a newer, manual or otherwise unverified history.
export function hasStatusHistoryOrderConflict(
  history: readonly RecordedStatusHistory[],
  previous: readonly RecordedMovement[],
  incoming: RecordedMovement,
): boolean {
  return history.some((entry) => {
    if (!isSameOrOlderMovement(entry.occurredAt, incoming.occurredAt)) {
      return false;
    }
    return entry.origin !== "GOALFY" || !previous.some(
      (movement) =>
        canAdvanceWithinMinute(movement, incoming) &&
        movement.occurredAt.getTime() === entry.occurredAt.getTime() &&
        statusForStage(movement.stageName) === entry.toStatus,
    );
  });
}
