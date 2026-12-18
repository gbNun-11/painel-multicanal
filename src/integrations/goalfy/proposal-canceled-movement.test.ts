import assert from "node:assert/strict";
import test from "node:test";

import { getInsuranceStatus } from "../../constants/insurance-status";
import { isSameOrOlderMovement } from "./movement-revision";
import { proposalCanceledMovementSchema } from "./proposal-canceled-movement";
import { acceptsProposalRevision } from "./proposal-pending-movement";

const fixture = () => ({
  integration: {
    source: "GOALFY", event: "card_moved", enterprise: "ICX",
    admId: "11111111-1111-4111-8111-111111111111",
    comId: "22222222-2222-4222-8222-222222222222",
    opportunityId: "33333333-3333-4333-8333-333333333333",
    externalId: "TEST-EXTERNAL", stageName: "proposal_canceled",
    occurredAt: "2026-12-17T15:33:00-03:00",
    idempotencyKey: "ICX:11111111-1111-4111-8111-111111111111:proposal_canceled:2026-12-17T15:33:00-03:00",
    product: "AUTOMOVEL BONIFICACAO",
  },
  proposal: {
    proposalNumber: "TEST-1", status: "proposta_cancelada",
  },
});

test("accepts cancellation for each currently supported product", () => {
  for (const product of ["AUTOMOVEL", "AUTOMOVEL BONIFICACAO", "MOTO", "CELULAR"]) {
    const input = fixture();
    input.integration.product = product;
    assert.deepEqual(proposalCanceledMovementSchema.parse(input), input);
  }
});

test("rejects cancellation payload with any extra proposal or customer fields", () => {
  for (const extra of [{ reasons: [] }, { observations: null }, { reason: "test" }, { grossPremium: "0.00" }]) {
    const input = fixture();
    assert.equal(proposalCanceledMovementSchema.safeParse({
      ...input, proposal: { ...input.proposal, ...extra },
    }).success, false);
  }
  assert.equal(proposalCanceledMovementSchema.safeParse({
    ...fixture(), client: { name: "INVALID" },
  }).success, false);
});

test("rejects missing number, mismatched status, stage and idempotency key", () => {
  for (const field of ["number", "status", "stage", "key"]) {
    const input = fixture();
    if (field === "number") input.proposal.proposalNumber = " ";
    if (field === "status") input.proposal.status = "proposta_recusada";
    if (field === "stage") input.integration.stageName = "issuance_pending";
    if (field === "key") input.integration.idempotencyKey = "invalid";
    assert.equal(proposalCanceledMovementSchema.safeParse(input).success, false);
  }
});

test("only awaiting and pending proposals can transition to canceled", () => {
  for (const status of ["aguardando_apolice", "pendencia_na_emissao"]) {
    assert.equal(acceptsProposalRevision(status), true);
  }
  for (const status of ["proposta_cancelada", "proposta_recusada", "apolice_emitida", "em_analise"]) {
    assert.equal(acceptsProposalRevision(status), false);
  }
});

test("rejects older or same-minute revisions after cancellation", () => {
  const canceledAt = new Date("2026-12-17T15:33:00-03:00");
  assert.equal(isSameOrOlderMovement(canceledAt, new Date("2026-12-17T15:32:00-03:00")), true);
  assert.equal(isSameOrOlderMovement(canceledAt, new Date("2026-12-17T15:33:59-03:00")), true);
  assert.equal(isSameOrOlderMovement(canceledAt, new Date("2026-12-17T15:34:00-03:00")), false);
});

test("canceled proposal uses the existing red status label", () => {
  assert.deepEqual(getInsuranceStatus("proposta_cancelada", null), {
    label: "Proposta Cancelada", tone: "red",
  });
});
