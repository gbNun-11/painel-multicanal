import "server-only";

import { pool } from "@/src/db";
import { getGoalfyCardUrl } from "@/src/integrations/goalfy/card-links";
import { PAGE_ACCESS, requirePageAccess } from "@/src/lib/require-page-access";

export interface AssetProposalRow {
  id: string;
  proposalNumber: string | null;
  policyNumber: string | null;
  proposalStatus: string;
  policyStatus: string | null;
  commercialUrl: string | null;
  administrativeUrl: string | null;
}

type Row = Omit<AssetProposalRow, "commercialUrl" | "administrativeUrl"> & {
  enterpriseId: string;
  commercialId: string | null;
  administrativeId: string | null;
};

const PAGE_SIZE = 10;

export async function getClientAssetProposals(clientId: string, assetId: string, requestedPage: number) {
  await requirePageAccess(PAGE_ACCESS.administrative);
  const values = [clientId, assetId];
  const filter = `p.client_id=$1::uuid AND EXISTS (
    SELECT 1 FROM proposal_assets pa
    WHERE pa.proposal_id=p.id AND pa.client_id=$1::uuid AND pa.asset_id=$2::uuid
  )`;
  const [count, active] = await Promise.all([
    pool.query<{ total: number }>(`SELECT count(*)::integer AS total FROM proposals p WHERE ${filter}`, values),
    pool.query<{ insured: boolean }>(`SELECT EXISTS (
      SELECT 1 FROM proposals p JOIN policies pol ON pol.proposal_id=p.id
      WHERE ${filter} AND lower(pol.status) IN ('emitida','ativa','vigente')
      AND (now() AT TIME ZONE 'America/Sao_Paulo')::date BETWEEN pol.starts_on AND pol.ends_on
    ) AS insured`, values),
  ]);
  const total = count.rows[0]?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(totalPages, Math.max(1, Number.isSafeInteger(requestedPage) ? requestedPage : 1));
  const result = await pool.query<Row>(`
    SELECT p.id, p.proposal_number AS "proposalNumber", pol.policy_number AS "policyNumber",
      p.status AS "proposalStatus", pol.status AS "policyStatus",
      ei.enterprise_id AS "enterpriseId", p.goalfy_commercial_card_id AS "commercialId",
      p.goalfy_administrative_card_id AS "administrativeId"
    FROM proposals p
    JOIN opportunities o ON o.id=p.opportunity_id AND o.client_id=p.client_id
    JOIN enterprise_insurers ei ON ei.id=o.enterprise_insurer_id
    LEFT JOIN policies pol ON pol.proposal_id=p.id
    WHERE ${filter}
    ORDER BY COALESCE(p.requested_at,p.created_at) DESC,p.created_at DESC,p.id DESC
    LIMIT $3 OFFSET $4
  `, [...values, PAGE_SIZE, (page - 1) * PAGE_SIZE]);
  const items = result.rows.map(({ enterpriseId, commercialId, administrativeId, ...row }) => ({
    ...row,
    commercialUrl: getGoalfyCardUrl(enterpriseId, "commercial", commercialId),
    administrativeUrl: getGoalfyCardUrl(enterpriseId, "administrative", administrativeId),
  }));
  return { items, insured: active.rows[0]?.insured ?? false, pagination: { page, pageSize: PAGE_SIZE, total, totalPages } };
}
