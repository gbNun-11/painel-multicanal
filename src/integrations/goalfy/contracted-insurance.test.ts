import assert from "node:assert/strict";
import test from "node:test";

import { resolveContractedInsurance } from "./contracted-insurance";

const received = { insurerName: "Suhai", susepCode: "TEST-SUSEP" };
const snapshot = {
  contractedInsurerName: "Suhai",
  contractedSusepCode: "TEST-SUSEP",
};

test("links a unique contracted insurer even when it differs from the opportunity origin", () => {
  assert.deepEqual(
    resolveContractedInsurance([{ insurer_id: "suhai", susep_id: "susep" }], received),
    { insurerId: "suhai", susepId: "susep", snapshot },
  );
});

test("preserves the received contract when no cadastral match exists", () => {
  assert.deepEqual(resolveContractedInsurance([], received), {
    insurerId: null, susepId: null, snapshot,
  });
});

test("does not arbitrarily link ambiguous contracts", () => {
  assert.deepEqual(
    resolveContractedInsurance([
      { insurer_id: "first", susep_id: "first-code" },
      { insurer_id: "second", susep_id: "second-code" },
    ], received),
    { insurerId: null, susepId: null, snapshot },
  );
});

test("preserves a correction without retaining a stale contract link", () => {
  const correction = { insurerName: "Porto Seguro - Azul", susepCode: "NEW" };
  assert.deepEqual(resolveContractedInsurance([], correction), {
    insurerId: null, susepId: null,
    snapshot: { contractedInsurerName: correction.insurerName, contractedSusepCode: correction.susepCode },
  });
});
