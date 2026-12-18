import assert from "node:assert/strict";
import test from "node:test";

import { isValidImei, resolveCellphoneAsset } from "./cellphone-asset-identity";

const imei = "490154203237518";
const otherImei = "356938035643809";
const equipment = (id: string, serial_number: string | null = imei) => ({
  id, serial_number, kind: "EQUIPMENT", equipment_type: "SMARTPHONE",
});

test("validates IMEI length and check digit", () => {
  assert.equal(isValidImei(imei), true);
  assert.equal(isValidImei(otherImei), true);
  for (const invalid of ["490154203237519", "123", "000000000000000", "49 015420 323751 8"])
    assert.equal(isValidImei(invalid), false);
});

test("reuses a unique IMEI scoped to the customer", () => {
  assert.deepEqual(resolveCellphoneAsset(imei, [], [equipment("A")]), { action: "reuse", id: "A" });
  assert.deepEqual(resolveCellphoneAsset(imei, [], []), { action: "create" });
});

test("new proposals without IMEI create an independent asset", () => {
  assert.deepEqual(resolveCellphoneAsset(null, [], []), { action: "create" });
});

test("revision preserves the linked asset and can fill a missing IMEI", () => {
  assert.deepEqual(resolveCellphoneAsset(null, [equipment("A")], []), { action: "reuse", id: "A" });
  assert.deepEqual(resolveCellphoneAsset(imei, [equipment("A", null)], []), { action: "reuse", id: "A" });
  assert.deepEqual(resolveCellphoneAsset(imei, [equipment("A")], [equipment("A")]), { action: "reuse", id: "A" });
});

test("revision cannot move to a new or another asset", () => {
  assert.equal(resolveCellphoneAsset(otherImei, [equipment("A")], []).action, "conflict");
  assert.equal(resolveCellphoneAsset(imei, [equipment("A", null)], [equipment("B")]).action, "conflict");
});

test("ambiguous IMEI, multiple links and non-phone equipment are rejected", () => {
  assert.equal(resolveCellphoneAsset(imei, [], [equipment("A"), equipment("B")]).action, "conflict");
  assert.equal(resolveCellphoneAsset(null, [equipment("A"), equipment("B")], []).action, "conflict");
  assert.equal(resolveCellphoneAsset(imei, [], [{ ...equipment("A"), equipment_type: "NOTEBOOK" }]).action, "conflict");
  assert.equal(resolveCellphoneAsset(null, [{ ...equipment("A"), kind: "VEHICLE" }], []).action, "conflict");
});
