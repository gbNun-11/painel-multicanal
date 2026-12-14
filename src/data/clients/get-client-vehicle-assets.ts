import "server-only";

import { z } from "zod";

import { pool } from "@/src/db";
import { PAGE_ACCESS, requirePageAccess } from "@/src/lib/require-page-access";

export type VehicleAssetGroup = "VEICULOS" | "MOTOS";

export interface ClientVehicleAsset {
  id: string;
  name: string;
  proposalNumber: string | null;
  grossPremium: string | null;
  proposalStatus: string | null;
  policyStatus: string | null;
  proposalCount: number;
  policyCount: number;
  endorsementCount: number;
}

export interface ClientVehicleAssetPage {
  items: ClientVehicleAsset[];
  total: number;
  nextOffset: number | null;
}

type VehicleRow = ClientVehicleAsset & { total: number };

const PAGE_SIZE = 5;

/**
 * One row per asset, showing its most recent proposal and lifetime counts.
 * Fetch one extra row to determine whether the next page exists.
 * Counts of proposals, policies and endorsements are computed only for the
 * requested slice, not for all vehicles belonging to the client.
 */
export async function getClientVehicleAssets(
  clientId: string,
  group: VehicleAssetGroup,
  offset = 0,
): Promise<ClientVehicleAssetPage> {
  await requirePageAccess(PAGE_ACCESS.administrative);

  if (
    !z.uuid().safeParse(clientId).success ||
    (group !== "VEICULOS" && group !== "MOTOS") ||
    !Number.isSafeInteger(offset) ||
    offset < 0 ||
    offset > 1000000
  ) {
    throw new Error("Parâmetros inválidos para a consulta de veículos.");
  }

  const { rows } = await pool.query<VehicleRow>(
    `
    WITH ranked_assets AS (
      SELECT a.id, a.label AS name,
             latest.id AS proposal_id,
             latest.proposal_number,
             latest.gross_premium,
             latest.status AS proposal_status,
             latest.sort_at,
             COUNT(*) OVER ()::integer AS total
      FROM client_assets a
      LEFT JOIN asset_vehicles v ON v.asset_id = a.id
      LEFT JOIN LATERAL (
        SELECT p.id, p.proposal_number, p.gross_premium, p.status,
               COALESCE(p.requested_at, p.created_at) AS sort_at
        FROM proposal_assets pa
        JOIN proposals p ON p.id = pa.proposal_id AND p.client_id = a.client_id
        WHERE pa.asset_id = a.id AND pa.client_id = a.client_id
        ORDER BY COALESCE(p.requested_at, p.created_at) DESC,
                 p.created_at DESC, p.id DESC
        LIMIT 1
      ) latest ON TRUE
      WHERE a.client_id = $1::uuid AND a.kind = 'VEHICLE'
        AND (COALESCE(v.category, '') ~* 'MOTO|MOTOCICLETA|CICLOMOTOR|SCOOTER') = $2::boolean
      ORDER BY latest.sort_at DESC NULLS LAST, a.id DESC
      LIMIT $3 OFFSET $4
    )
    SELECT r.id, r.name,
           r.proposal_number AS "proposalNumber",
           r.gross_premium AS "grossPremium",
           r.proposal_status AS "proposalStatus",
           policy.status AS "policyStatus",
           totals.proposals AS "proposalCount",
           totals.policies AS "policyCount",
           totals.endorsements AS "endorsementCount",
           r.total
    FROM ranked_assets r
    LEFT JOIN policies policy ON policy.proposal_id = r.proposal_id
    CROSS JOIN LATERAL (
      SELECT COUNT(DISTINCT p.id)::integer AS proposals,
             COUNT(DISTINCT pol.id)::integer AS policies,
             COUNT(DISTINCT e.id)::integer AS endorsements
      FROM proposal_assets pa
      JOIN proposals p ON p.id = pa.proposal_id AND p.client_id = $1::uuid
      LEFT JOIN policies pol ON pol.proposal_id = p.id
      LEFT JOIN policy_endorsements e ON e.policy_id = pol.id
      WHERE pa.asset_id = r.id AND pa.client_id = $1::uuid
    ) totals
    ORDER BY r.sort_at DESC NULLS LAST, r.id DESC
    `,
    [clientId, group === "MOTOS", PAGE_SIZE + 1, offset],
  );

  return {
    items: rows.slice(0, PAGE_SIZE).map(({ total: _total, ...item }) => {
      // Exclude the window count from the item sent to the browser.
      void _total;
      return item;
    }),
    total: rows[0]?.total ?? 0,
    nextOffset: rows.length > PAGE_SIZE ? offset + PAGE_SIZE : null,
  };
}
