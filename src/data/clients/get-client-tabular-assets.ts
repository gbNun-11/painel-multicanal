import "server-only";

import { z } from "zod";

import {
  isTabularAssetGroup,
  type TabularAssetGroup,
} from "@/src/constants/client-asset-groups";
import { pool } from "@/src/db";
import { PAGE_ACCESS, requirePageAccess } from "@/src/lib/require-page-access";

export interface ClientTabularAsset {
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

export interface ClientTabularAssetPage {
  items: ClientTabularAsset[];
  total: number;
  nextOffset: number | null;
}

type AssetRow = ClientTabularAsset & { total: number };

const PAGE_SIZE = 5;

/**
 * One row per asset, showing its most recent proposal and lifetime counts.
 * Fetch one extra row to determine whether the next page exists.
 * Counts of proposals, policies and endorsements are computed only for the
 * requested slice, not for all assets belonging to the client.
 */
export async function getClientTabularAssets(
  clientId: string,
  group: TabularAssetGroup,
  offset = 0,
): Promise<ClientTabularAssetPage> {
  await requirePageAccess(PAGE_ACCESS.administrative);

  if (
    !z.uuid().safeParse(clientId).success ||
    !isTabularAssetGroup(group) ||
    !Number.isSafeInteger(offset) ||
    offset < 0 ||
    offset > 1000000
  ) {
    throw new Error("Parâmetros inválidos para a consulta de bens.");
  }

  const { rows } = await pool.query<AssetRow>(
    `
    WITH ranked_assets AS (
      SELECT a.id,
             CASE
               WHEN a.kind = 'EQUIPMENT' AND $2::text = 'PORTATEIS'
                 THEN COALESCE(NULLIF(BTRIM(e.model), ''), a.label)
               WHEN a.kind = 'BIKE' THEN COALESCE(NULLIF(BTRIM(b.model), ''), a.label)
               ELSE a.label
             END AS name,
             latest.id AS proposal_id,
             latest.proposal_number,
             latest.gross_premium,
             latest.status AS proposal_status,
             latest.sort_at,
             COUNT(*) OVER ()::integer AS total
      FROM client_assets a
      LEFT JOIN asset_vehicles v ON v.asset_id = a.id
      LEFT JOIN asset_equipment e ON e.asset_id = a.id
      LEFT JOIN asset_bikes b ON b.asset_id = a.id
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
      WHERE a.client_id = $1::uuid
        AND CASE
          WHEN a.kind = 'VEHICLE' THEN
            CASE WHEN COALESCE(v.category, '') ~* 'MOTO|MOTOCICLETA|CICLOMOTOR|SCOOTER'
              THEN 'MOTOS' ELSE 'VEICULOS' END
          WHEN a.kind = 'EQUIPMENT' THEN
            CASE WHEN COALESCE(e.equipment_type, '') ~* 'CELULAR|SMARTPHONE|TELEFONE|IPHONE'
              THEN 'CELULARES' ELSE 'PORTATEIS' END
          WHEN a.kind = 'BIKE' THEN 'BIKES'
          WHEN a.kind = 'PROPERTY' THEN 'IMOVEIS'
          ELSE NULL
        END = $2::text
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
    [clientId, group, PAGE_SIZE + 1, offset],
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
