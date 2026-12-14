import assert from "node:assert/strict";
import test from "node:test";

import { getVehicleStatus } from "./vehicle-status";

test("uses the six requested labels and tones", () => {
  assert.deepEqual(getVehicleStatus("em_analise", null), { label: "Aguardando Apólice", tone: "yellow" });
  assert.deepEqual(getVehicleStatus("cancelada", null), { label: "Proposta Cancelada", tone: "red" });
  assert.deepEqual(getVehicleStatus("recusada", null), { label: "Proposta Recusada", tone: "red" });
  assert.deepEqual(getVehicleStatus("Pendência na Emissão", null), { label: "Pendência na Emissão", tone: "yellow" });
  assert.deepEqual(getVehicleStatus("em_analise", "emitida"), { label: "Apólice Emitida", tone: "green" });
  assert.deepEqual(getVehicleStatus("em_analise", "cancelada"), { label: "Apólice Cancelada", tone: "red" });
});

test("does not infer a status for unknown values or assets without proposals", () => {
  assert.deepEqual(getVehicleStatus(null, null), { label: "—", tone: "neutral" });
  assert.equal(getVehicleStatus("em_analise", "desconhecido").tone, "neutral");
  assert.equal(getVehicleStatus("constructor", null).tone, "neutral");
});
