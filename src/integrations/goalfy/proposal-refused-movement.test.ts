import assert from "node:assert/strict";
import test from "node:test";

import { getInsuranceStatus } from "../../constants/insurance-status";
import { isSameOrOlderMovement } from "./movement-revision";
import { proposalCanceledMovementSchema } from "./proposal-canceled-movement";
import { acceptsProposalRevision } from "./proposal-pending-movement";
import { proposalRefusedMovementSchema } from "./proposal-refused-movement";

const fixture = () => ({
  integration: {
    source: "GOALFY", event: "card_moved", enterprise: "ICX",
    admId: "11111111-1111-4111-8111-111111111111",
    comId: "22222222-2222-4222-8222-222222222222",
    opportunityId: "33333333-3333-4333-8333-333333333333",
    externalId: "44444444-4444-4444-8444-444444444444",
    stageName: "proposal_refused",
    occurredAt: "2026-12-23T09:03:00-03:00",
    idempotencyKey: "ICX:11111111-1111-4111-8111-111111111111:proposal_refused:2026-12-23T09:03:00-03:00",
    product: "CELULAR",
  },
  proposal: {
    proposalNumber: "11-12345678", status: "proposta_recusada",
  },
});

test("accepts status-only refusal for all supported products and enterprises", () => {
  for (const enterprise of ["ICX", "INRI"]) {
    for (const product of ["AUTOMOVEL", "AUTOMOVEL BONIFICACAO", "MOTO", "CELULAR"]) {
      const input = fixture();
      input.integration.enterprise = enterprise;
      input.integration.product = product;
      input.integration.idempotencyKey = [
        enterprise, input.integration.admId, input.integration.stageName, input.integration.occurredAt,
      ].join(":");
      assert.deepEqual(proposalRefusedMovementSchema.parse(input), input);
    }
  }
});

test("rejects refusal payloads that contain reasons, observations or changes to proposal data", () => {
  for (const extra of [{ reasons: [] }, { observations: null }, { reason: "test" }, { grossPremium: "0.00" }]) {
    const input = fixture();
    assert.equal(proposalRefusedMovementSchema.safeParse({
      ...input, proposal: { ...input.proposal, ...extra },
    }).success, false);
  }
  for (const extra of [{ client: {} }, { asset: {} }, { coverages: [] }, { productDetails: {} }]) {
    assert.equal(proposalRefusedMovementSchema.safeParse({
      ...fixture(), ...extra,
    }).success, false);
  }
});

test("rejects missing number, incompatible stages and status, forged key and unsupported product", () => {
  for (const field of ["number", "status", "stage", "key", "product"]) {
    const input = fixture();
    if (field === "number") input.proposal.proposalNumber = " ";
    if (field === "status") input.proposal.status = "proposta_cancelada";
    if (field === "stage") input.integration.stageName = "proposal_recused";
    if (field === "key") input.integration.idempotencyKey = "invalid";
    if (field === "product") input.integration.product = "RESIDENCIAL";
    assert.equal(proposalRefusedMovementSchema.safeParse(input).success, false);
  }
});

test("cancellation and refusal cannot be processed as each other", () => {
  assert.equal(proposalCanceledMovementSchema.safeParse(fixture()).success, false);
  const canceled = fixture();
  canceled.integration.stageName = "proposal_canceled";
  canceled.integration.idempotencyKey = canceled.integration.idempotencyKey.replace("proposal_refused", "proposal_canceled");
  canceled.proposal.status = "proposta_cancelada";
  assert.equal(proposalCanceledMovementSchema.safeParse(canceled).success, true);
  assert.equal(proposalRefusedMovementSchema.safeParse(canceled).success, false);
});

test("only awaiting and pending proposals can transition to refused", () => {
  for (const status of ["aguardando_apolice", "pendencia_na_emissao"]) {
    assert.equal(acceptsProposalRevision(status), true);
  }
  for (const status of ["proposta_recusada", "proposta_cancelada", "apolice_emitida", "em_analise"]) {
    assert.equal(acceptsProposalRevision(status), false);
  }
});

test("rejects older and same-minute movements after refusal", () => {
  const refusedAt = new Date("2026-12-23T09:03:00-03:00");
  assert.equal(isSameOrOlderMovement(refusedAt, new Date("2026-12-23T09:02:00-03:00")), true);
  assert.equal(isSameOrOlderMovement(refusedAt, new Date("2026-12-23T09:03:59-03:00")), true);
  assert.equal(isSameOrOlderMovement(refusedAt, new Date("2026-12-23T09:04:00-03:00")), false);
});

test("refused proposal uses the existing red status label", () => {
  assert.deepEqual(getInsuranceStatus("proposta_recusada", null), {
    label: "Proposta Recusada", tone: "red",
  });
});
