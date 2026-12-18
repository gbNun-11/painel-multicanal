import assert from "node:assert/strict";
import test from "node:test";

import {
  acceptsProposalRevision,
  pendingReasonText,
  proposalPendingMovementSchema,
} from "./proposal-pending-movement";

const fixture = () => ({
  integration: {
    source: "GOALFY", event: "card_moved", enterprise: "ICX",
    admId: "11111111-1111-4111-8111-111111111111",
    comId: "22222222-2222-4222-8222-222222222222",
    opportunityId: "33333333-3333-4333-8333-333333333333",
    externalId: "TEST-EXTERNAL", stageName: "issuance_pending",
    occurredAt: "2026-12-16T10:02:00-03:00",
    idempotencyKey: "ICX:11111111-1111-4111-8111-111111111111:issuance_pending:2026-12-16T10:02:00-03:00",
    product: "AUTOMOVEL",
  },
  proposal: {
    proposalNumber: "TEST-1", status: "pendencia_na_emissao",
    reasons: ["Vistoria Reprovada ou Pendente", "Em análise"],
    observations: null as string | null,
  },
});

test("accepts the normalized status-only payload", () => {
  const parsed = proposalPendingMovementSchema.parse(fixture());
  assert.deepEqual(parsed.proposal.reasons, ["Vistoria Reprovada ou Pendente", "Em análise"]);
  assert.equal(parsed.proposal.observations, null);
});

test("accepts bonification, motorcycle and cellphone", () => {
  for (const product of ["AUTOMOVEL BONIFICACAO", "MOTO", "CELULAR"]) {
    const input = fixture();
    input.integration.product = product;
    assert.equal(proposalPendingMovementSchema.safeParse(input).success, true);
  }
});

test("rejects empty, blank and duplicate reasons", () => {
  for (const reasons of [[], [" "], ["Em análise", " Em análise "]]) {
    const input = fixture();
    input.proposal.reasons = reasons;
    assert.equal(proposalPendingMovementSchema.safeParse(input).success, false);
  }
});

test("rejects mismatched stage, status and idempotency key", () => {
  for (const field of ["stage", "status", "key"]) {
    const input = fixture();
    if (field === "stage") input.integration.stageName = "proposal_canceled";
    if (field === "status") input.proposal.status = "proposta_cancelada";
    if (field === "key") input.integration.idempotencyKey = "invalid";
    assert.equal(proposalPendingMovementSchema.safeParse(input).success, false);
  }
});

test("status-only payload cannot overwrite proposal data", () => {
  const input = { ...fixture(), client: { name: "INVALID" } };
  assert.equal(proposalPendingMovementSchema.safeParse(input).success, false);
  const other = fixture();
  assert.equal(proposalPendingMovementSchema.safeParse({
    ...other, proposal: { ...other.proposal, grossPremium: "0.00" },
  }).success, false);
});

test("keeps all selected reasons and optional observations in history text", () => {
  const input = fixture();
  input.proposal.observations = "Aguardando retorno";
  const parsed = proposalPendingMovementSchema.parse(input);
  assert.equal(pendingReasonText(parsed.proposal),
    "Vistoria Reprovada ou Pendente\nEm análise\nObservações: Aguardando retorno");
});

test("only awaiting and pending proposals accept revisions or pending events", () => {
  assert.equal(acceptsProposalRevision("aguardando_apolice"), true);
  assert.equal(acceptsProposalRevision("pendencia_na_emissao"), true);
  for (const status of ["proposta_cancelada", "proposta_recusada", "apolice_emitida", "em_analise"]) {
    assert.equal(acceptsProposalRevision(status), false);
  }
});
