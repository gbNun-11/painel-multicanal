import assert from "node:assert/strict";
import test from "node:test";

import { getInsuranceStatus } from "./insurance-status";

test("uses the six requested labels and tones", () => {
  assert.deepEqual(getInsuranceStatus("em_analise", null), { label: "Aguardando Apólice", tone: "yellow" });
  assert.deepEqual(getInsuranceStatus("cancelada", null), { label: "Proposta Cancelada", tone: "red" });
  assert.deepEqual(getInsuranceStatus("recusada", null), { label: "Proposta Recusada", tone: "red" });
  assert.deepEqual(getInsuranceStatus("Pendência na Emissão", null), { label: "Pendência na Emissão", tone: "yellow" });
  assert.deepEqual(getInsuranceStatus("em_analise", "emitida"), { label: "Apólice Emitida", tone: "green" });
  assert.deepEqual(getInsuranceStatus("em_analise", "cancelada"), { label: "Apólice Cancelada", tone: "red" });
});

test("does not infer a status for unknown values or assets without proposals", () => {
  assert.deepEqual(getInsuranceStatus(null, null), { label: "—", tone: "neutral" });
  assert.equal(getInsuranceStatus("em_analise", "desconhecido").tone, "neutral");
  assert.equal(getInsuranceStatus("constructor", null).tone, "neutral");
});
