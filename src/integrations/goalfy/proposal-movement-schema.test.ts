import assert from "node:assert/strict";
import test from "node:test";

import { isOlderMovement, movementRevisionKey } from "./movement-revision";
import { proposalMovementSchema } from "./proposal-movement-schema";

const fixture = () => {
  const integration = {
    source: "GOALFY", event: "card_moved", enterprise: "ICX",
    admId: "11111111-1111-4111-8111-111111111111",
    comId: "22222222-2222-4222-8222-222222222222",
    opportunityId: "33333333-3333-4333-8333-333333333333",
    externalId: "TEST-EXTERNAL", stageName: "data_proposal",
    occurredAt: "2026-12-16T10:45:00-03:00",
    idempotencyKey: "ICX:11111111-1111-4111-8111-111111111111:data_proposal:2026-12-16T10:45:00-03:00",
    product: "AUTOMOVEL",
  };
  return {
    integration,
    client: {
      name: "CLIENTE TESTE", personType: "PF", document: "52998224725",
      phone: null, email: null, birthDate: null, sex: null, birthCountry: null,
      profession: null, monthlyIncomeRange: null, address: null, addressNumber: null,
      addressComplement: null, neighborhood: null, city: null, state: null, zipCode: null,
    },
    proposal: {
      proposalNumber: "TEST-1", quoteNumber: null, insurerName: "Seguradora Teste",
      susepCode: "TEST", planName: "MOTO", requestedOn: "2026-09-08",
      startsOn: "2026-09-09", endsOn: "2027-09-09", operationType: null, bonusClass: null,
      grossPremium: "1266.63", netPremium: "1179.58",
      insuredPaymentMethod: null, insuredPaymentInstallments: 12,
    },
    asset: {
      kind: "VEHICLE", label: "MOTO TESTE",
      vehicle: {
        description: "MOTO TESTE", make: "TESTE", model: null, fipeCode: "123456-7",
        plate: "ABC1D23" as string | null, chassis: null,
        manufactureYear: 2024, modelYear: 2025, passengerCapacity: 2,
        fuel: "GASOLINA", category: "MOTONETA", transmission: "NÃO AUTOMÁTICO",
        usageType: "PARTICULAR", overnightZipCode: "12345678",
      },
    },
    participants: [{
      role: "condutor_principal", nameSnapshot: "CONDUTOR TESTE",
      documentSnapshot: null, detailsSnapshot: { birthDate: null },
    }],
    coverages: [{
      description: "COMPREENSIVA", insuredLimit: null, deductible: "1622.00",
      premium: "1179.58", extraDetails: {
        group: "Casco", limitDescription: "100.00%",
        deductibleDescription: "R$ 1.622,00", premiumDescription: "R$ 1.179,58",
      },
    }],
    productDetails: {
      negotiatedCommissionPercent: "25", validityDescription: null,
      observations: null, region: "Sudeste",
    },
  };
};

test("accepts normalized vehicle movement with null fields and opportunity product preserved", () => {
  const result = proposalMovementSchema.parse(fixture());
  assert.equal(result.asset.vehicle.model, null);
  assert.equal(result.integration.product, "AUTOMOVEL");
  assert.equal(result.coverages[0].extraDetails.limitDescription, "100.00%");
});

test("rejects forged idempotency key", () => {
  const input = fixture();
  input.integration.idempotencyKey = "invalid";
  assert.equal(proposalMovementSchema.safeParse(input).success, false);
});

test("rejects other movement stages", () => {
  const input = fixture();
  input.integration.stageName = "data_policy";
  assert.equal(proposalMovementSchema.safeParse(input).success, false);
});

test("rejects a vehicle without plate or chassis", () => {
  const input = fixture();
  input.asset.vehicle.plate = null;
  assert.equal(proposalMovementSchema.safeParse(input).success, false);
});

test("rejects reversed validity dates", () => {
  const input = fixture();
  input.proposal.endsOn = "2025-01-01";
  assert.equal(proposalMovementSchema.safeParse(input).success, false);
});

test("same event and same normalized content produce the same revision", () => {
  const input = proposalMovementSchema.parse(fixture());
  assert.equal(movementRevisionKey(input), movementRevisionKey(proposalMovementSchema.parse(fixture())));
  const reordered = { ...input, client: Object.fromEntries(Object.entries(input.client).reverse()) };
  assert.equal(movementRevisionKey(input), movementRevisionKey(proposalMovementSchema.parse(reordered)));
});

test("corrected values create another revision even in the same minute", () => {
  const first = proposalMovementSchema.parse(fixture());
  const corrected = proposalMovementSchema.parse(fixture());
  corrected.proposal.grossPremium = "1300.00";
  corrected.client.phone = "11999999999";
  corrected.asset.vehicle.model = "MODELO CORRIGIDO";
  assert.equal(first.integration.idempotencyKey, corrected.integration.idempotencyKey);
  assert.notEqual(movementRevisionKey(first), movementRevisionKey(corrected));
});

test("only strictly older movements are rejected by timestamp", () => {
  const last = new Date("2026-12-16T10:45:00-03:00");
  assert.equal(isOlderMovement(last, new Date("2026-12-16T10:44:00-03:00")), true);
  assert.equal(isOlderMovement(last, new Date("2026-12-16T10:45:00-03:00")), false);
  assert.equal(isOlderMovement(last, new Date("2026-12-16T10:46:00-03:00")), false);
  assert.equal(isOlderMovement(null, last), false);
});
