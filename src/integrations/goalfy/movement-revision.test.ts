import assert from "node:assert/strict";
import test from "node:test";

import {
  canAdvanceWithinMinute,
  hasMovementOrderConflict,
  hasStatusHistoryOrderConflict,
} from "./movement-revision";

const movement = (stageName: string, date = "2026-12-23T11:04:00-03:00", proposalNumber = "11-12345678") => ({
  stageName, proposalNumber, occurredAt: new Date(date),
});

const data = movement("data_proposal");
const pending = movement("issuance_pending");
const canceled = movement("proposal_canceled");
const refused = movement("proposal_refused");
const history = (toStatus: string, origin = "GOALFY", occurredAt = data.occurredAt) => ({
  toStatus, origin, occurredAt,
});

test("accepts pending after proposal creation or revision at the exact same minute", () => {
  assert.equal(canAdvanceWithinMinute(data, pending), true);
  assert.equal(hasMovementOrderConflict([data], pending), false);
  assert.equal(hasStatusHistoryOrderConflict([history("aguardando_apolice")], [data], pending), false);
});

test("accepts cancellation or refusal directly or after pending in the same minute", () => {
  for (const terminal of [canceled, refused]) {
    assert.equal(hasMovementOrderConflict([data], terminal), false);
    assert.equal(hasMovementOrderConflict([pending, data], terminal), false);
    assert.equal(hasStatusHistoryOrderConflict([
      history("aguardando_apolice"), history("pendencia_na_emissao"),
    ], [pending, data], terminal), false);
  }
});

test("rejects same-stage revisions, backward movements and mutually exclusive final states", () => {
  for (const stage of [data, pending, canceled, refused]) {
    assert.equal(hasMovementOrderConflict([stage], stage), true);
  }
  assert.equal(hasMovementOrderConflict([pending], data), true);
  for (const terminal of [canceled, refused]) {
    for (const incoming of [data, pending, canceled, refused]) {
      assert.equal(hasMovementOrderConflict([data, terminal], incoming), true);
    }
  }
});

test("does not allow a same-minute transition for a different proposal on the same card", () => {
  const other = movement("data_proposal", undefined, "11-98765432");
  assert.equal(hasMovementOrderConflict([other, data], pending), true);
});

test("rejects truly older movements even when status transition would otherwise be allowed", () => {
  assert.equal(hasMovementOrderConflict([data], movement("issuance_pending", "2026-12-23T11:03:00-03:00")), true);
  assert.equal(hasMovementOrderConflict([movement("data_proposal", "2026-12-23T11:04:30-03:00")], pending), true);
});

test("allows later minutes and forward transitions with matching absolute timezone", () => {
  assert.equal(hasMovementOrderConflict([data], movement("data_proposal", "2026-12-23T11:05:00-03:00")), false);
  assert.equal(hasMovementOrderConflict([data], movement("issuance_pending", "2026-12-23T14:04:00Z")), false);
  assert.equal(hasMovementOrderConflict([], pending), false);
});

test("does not bypass manual, mismatched, missing-event or later history", () => {
  assert.equal(hasStatusHistoryOrderConflict([history("aguardando_apolice", "manual")], [data], pending), true);
  assert.equal(hasStatusHistoryOrderConflict([history("pendencia_na_emissao")], [data], pending), true);
  assert.equal(hasStatusHistoryOrderConflict([history("aguardando_apolice")], [], pending), true);
  assert.equal(hasStatusHistoryOrderConflict([history("aguardando_apolice", "GOALFY", new Date("2026-12-23T11:05:00-03:00"))], [data], pending), true);
  assert.equal(hasStatusHistoryOrderConflict([history("aguardando_apolice", "GOALFY", new Date("2026-12-23T11:03:00-03:00"))], [], pending), false);
});
