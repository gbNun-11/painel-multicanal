import { ENTERPRISE_IDS } from "@/src/constants/enterprises";

const boards = {
  [ENTERPRISE_IDS.INRI]: {
    commercial: "1b09929e-0788-4a59-8d1f-befcca4b7c80",
    administrative: "2eb9170c-2be8-4a7a-a142-da5fc56b7bc9",
  },
  [ENTERPRISE_IDS.ICX]: {
    commercial: "a0d1d4af-df27-48a6-97e2-14604731aa14",
    administrative: "7cb1ed95-a91d-4817-bf00-a4ebd309aedf",
  },
} as const;

export function normalizeGoalfyCardId(value: unknown): string | null {
  return typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
    ? value.toLowerCase() : null;
}

export function readCreatedGoalfyCardId(body: unknown): string | null {
  return body && typeof body === "object" && "id" in body
    ? normalizeGoalfyCardId(body.id) : null;
}

export function getGoalfyCardUrl(
  enterpriseId: string,
  kind: "commercial" | "administrative",
  cardId: unknown,
): string | null {
  const id = normalizeGoalfyCardId(cardId);
  const board = Object.hasOwn(boards, enterpriseId)
    ? boards[enterpriseId as keyof typeof boards][kind] : null;
  return board && id ? `https://app.goalfy.com.br/board/${board}/cards/${id}` : null;
}
