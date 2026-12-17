import assert from "node:assert/strict";
import test from "node:test";

import { ENTERPRISE_IDS } from "@/src/constants/enterprises";

import { getGoalfyCardUrl, readCreatedGoalfyCardId } from "./card-links";

const id = "11111111-1111-4111-8111-111111111111";

test("routes both card types to their originating enterprise", () => {
  for (const [enterprise, commercial, administrative] of [
    [ENTERPRISE_IDS.INRI, "1b09929e-0788-4a59-8d1f-befcca4b7c80", "2eb9170c-2be8-4a7a-a142-da5fc56b7bc9"],
    [ENTERPRISE_IDS.ICX, "a0d1d4af-df27-48a6-97e2-14604731aa14", "7cb1ed95-a91d-4817-bf00-a4ebd309aedf"],
  ]) {
    assert.equal(getGoalfyCardUrl(enterprise, "commercial", id), `https://app.goalfy.com.br/board/${commercial}/cards/${id}`);
    assert.equal(getGoalfyCardUrl(enterprise, "administrative", id), `https://app.goalfy.com.br/board/${administrative}/cards/${id}`);
  }
});

test("does not build a link for unknown companies or absent or invalid IDs", () => {
  assert.equal(getGoalfyCardUrl("unknown", "commercial", id), null);
  for (const invalid of [null, undefined, "", "https://example.com", "../card"]) {
    assert.equal(getGoalfyCardUrl(ENTERPRISE_IDS.ICX, "commercial", invalid), null);
  }
});

test("only accepts a UUID from the explicit creation response ID", () => {
  assert.equal(readCreatedGoalfyCardId({ id }), id);
  assert.equal(readCreatedGoalfyCardId({ id: "invalid" }), null);
  assert.equal(readCreatedGoalfyCardId({ opportunityId: id }), null);
  assert.equal(readCreatedGoalfyCardId(null), null);
});
