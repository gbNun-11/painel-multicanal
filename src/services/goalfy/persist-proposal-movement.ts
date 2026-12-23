import "server-only";

import type { PoolClient } from "pg";

import { pool } from "@/src/db";
import { resolveCellphoneAsset } from "@/src/integrations/goalfy/cellphone-asset-identity";
import { resolveContractedInsurance } from "@/src/integrations/goalfy/contracted-insurance";
import {
  hasMovementOrderConflict,
  hasStatusHistoryOrderConflict,
  type RecordedMovement,
  type RecordedStatusHistory,
} from "@/src/integrations/goalfy/movement-revision";
import {
  canceledProposalStatus,
  type ProposalCanceledMovement,
} from "@/src/integrations/goalfy/proposal-canceled-movement";
import type { CellphoneProposalMovement, ProposalMovement } from "@/src/integrations/goalfy/proposal-movement-schema";
import {
  acceptsProposalRevision,
  awaitingProposalStatus,
  pendingProposalStatus,
  pendingReasonText,
  type ProposalPendingMovement,
} from "@/src/integrations/goalfy/proposal-pending-movement";
import {
  refusedProposalStatus,
  type ProposalRefusedMovement,
} from "@/src/integrations/goalfy/proposal-refused-movement";

export class MovementConflict extends Error {
  constructor(public readonly code: string) {
    super(code);
  }
}

function conflict(code: string): never {
  throw new MovementConflict(code);
}
const source = "GOALFY";
const awaiting = awaitingProposalStatus;
type Values = Record<string, string | number | null | undefined>;

// Names are supplied only by static maps in this module; values are parameters.
async function applyProvidedFields(
  tx: PoolClient,
  table: "clients" | "asset_vehicles" | "asset_equipment",
  key: "id" | "asset_id",
  id: string,
  values: Values,
) {
  const entries = Object.entries(values).filter(([, value]) => value != null);
  if (!entries.length) return;
  const assignments = entries.map(([column], i) => `${column} = $${i + 2}`);
  if (table === "clients") assignments.push("updated_at = now()");
  await tx.query(
    `UPDATE ${table} SET ${assignments.join(", ")} WHERE ${key} = $1 AND (${entries.map(([column], i) => `${column} IS DISTINCT FROM $${i + 2}`).join(" OR ")})`,
    [id, ...entries.map(([, value]) => value)],
  );
}

export async function persistProposalMovement(
  input: ProposalMovement | CellphoneProposalMovement | ProposalPendingMovement | ProposalCanceledMovement | ProposalRefusedMovement,
) {
  const tx = await pool.connect();
  const i = input.integration;
  const payload = JSON.stringify(input);
  const occurred = new Date(i.occurredAt);
  const incoming: RecordedMovement = {
    stageName: i.stageName,
    proposalNumber: input.proposal.proposalNumber,
    occurredAt: occurred,
  };
  const sourceId = [i.enterprise, i.admId, input.proposal.proposalNumber].join(":");
  try {
    await tx.query("BEGIN");
    // Lock the card BEFORE deduplication to serialize corrections and retries.
    await tx.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [
      "GOALFY:" + i.enterprise + ":" + i.admId,
    ]);
    // Exact retries are successful no-ops; conflicting payloads for the same event are rejected.
    const prior = await tx.query<{ status: string; same: boolean }>(
      `SELECT status, payload = $3::jsonb AS same FROM integration_events
       WHERE source=$1 AND external_event_id=$2`,
      [source, i.idempotencyKey, payload],
    );
    if (prior.rows.length) {
      if (prior.rows[0].status !== "processado" || !prior.rows[0].same)
        conflict("evento_idempotente_incompativel");
      await tx.query("COMMIT");
      return { status: "duplicado" as const };
    }
    const recentMovements = await tx.query<RecordedMovement>(
      `SELECT kind AS "stageName",
        payload->'proposal'->>'proposalNumber' AS "proposalNumber",
        (payload->'integration'->>'occurredAt')::timestamptz AS "occurredAt"
       FROM integration_events
       WHERE source=$1 AND status='processado'
       AND kind IN ('data_proposal','issuance_pending','proposal_canceled','proposal_refused')
       AND payload->'integration'->>'enterprise'=$2
       AND payload->'integration'->>'admId'=$3
       AND (payload->'integration'->>'occurredAt')::timestamptz >= date_trunc('minute', $4::timestamptz)`,
      [source, i.enterprise, i.admId, occurred],
    );
    if (hasMovementOrderConflict(recentMovements.rows, incoming))
      conflict("movimentacao_antiga");
    const event = await tx.query<{ id: string }>(
      `INSERT INTO integration_events (source, external_event_id, kind, payload)
       VALUES ($1,$2,$3,$4::jsonb) ON CONFLICT (source, external_event_id) DO NOTHING RETURNING id`,
      [source, i.idempotencyKey, i.stageName, payload],
    );
    if (!event.rows.length) conflict("evento_idempotente_incompativel");
    const bound = await tx.query(
      `SELECT id FROM integration_events
       WHERE source=$1 AND status='processado'
       AND payload->'integration'->>'enterprise'=$2
       AND payload->'integration'->>'admId'=$3
       AND (payload->'integration'->>'opportunityId' IS DISTINCT FROM $4
         OR payload->'integration'->>'comId' IS DISTINCT FROM $5)
       LIMIT 1`,
      [source, i.enterprise, i.admId, i.opportunityId, i.comId],
    );
    if (bound.rows.length) conflict("cartao_administrativo_incompativel");
    // Serialize writes to the existing customer and opportunity, including vehicles.
    const result = await tx.query<{
      client_id: string;
      document: string;
      person_type: string;
      external_id: string;
      product: string;
      enterprise_id: string;
      enterprise_name: string;
    }>(
      `SELECT c.id AS client_id, c.document, c.person_type, o.external_id, o.product,
         ei.enterprise_id, e.name AS enterprise_name
       FROM opportunities o JOIN clients c ON c.id=o.client_id
       JOIN enterprise_insurers ei ON ei.id=o.enterprise_insurer_id
       JOIN enterprises e ON e.id=ei.enterprise_id
       WHERE o.id=$1 FOR UPDATE OF c,o`,
      [i.opportunityId],
    );
    const scope = result.rows[0];
    if (!scope) conflict("oportunidade_nao_encontrada");
    const enterpriseName = scope.enterprise_name
      .trim()
      .replace(/\s+/g, " ")
      .toUpperCase();
    const enterpriseMatches =
      i.enterprise === "ICX"
        ? enterpriseName === "ICX CORRETORA LTDA"
        : [
            "INRI CORRETORA",
            "INRI CORRETORA DE SEGUROS E CONSORCIOS LTDA",
          ].includes(enterpriseName);
    if (
      !enterpriseMatches ||
      ("client" in input &&
        (scope.document !== input.client.document ||
          scope.person_type !== input.client.personType)) ||
      scope.external_id !== i.externalId ||
      scope.product !== i.product
    )
      conflict("oportunidade_incompativel");
    // Distribution batches may be deleted; validate surviving card mappings when available.
    const cards = await tx.query<{
      opportunity_id: string;
      goalfy_card_id: string;
    }>(
      `SELECT opportunity_id, goalfy_card_id FROM goalfy_distribution_batch_items
       WHERE goalfy_card_id IS NOT NULL AND status='confirmed'
       AND (opportunity_id=$1 OR goalfy_card_id=$2)`,
      [i.opportunityId, i.comId],
    );
    if (
      cards.rows.some(
        (r) =>
          r.goalfy_card_id === i.comId && r.opportunity_id !== i.opportunityId,
      ) ||
      (cards.rows.some((r) => r.opportunity_id === i.opportunityId) &&
        !cards.rows.some(
          (r) =>
            r.opportunity_id === i.opportunityId &&
            r.goalfy_card_id === i.comId,
        ))
    )
      conflict("cartao_comercial_incompativel");
    const existing = await tx.query<{
      id: string;
      status: string;
      proposal_number: string | null;
      goalfy_commercial_card_id: string | null;
      goalfy_administrative_card_id: string | null;
      source_system: string | null;
      source_external_id: string | null;
    }>(
      `SELECT id,status,proposal_number,source_system,source_external_id,goalfy_commercial_card_id,goalfy_administrative_card_id FROM proposals
       WHERE opportunity_id=$1 AND (proposal_number=$2 OR (source_system=$3 AND source_external_id=$4))
       FOR UPDATE`,
      [i.opportunityId, input.proposal.proposalNumber, source, sourceId],
    );
    if (existing.rows.length > 1) conflict("proposta_ambigua");
    const previous = existing.rows[0];
    if (
      previous &&
      (previous.source_system !== source ||
        previous.source_external_id !== sourceId ||
        previous.proposal_number !== input.proposal.proposalNumber)
    )
      conflict("proposta_existente_sem_vinculo_goalfy");
    if (previous) {
      if (
        (previous.goalfy_commercial_card_id && previous.goalfy_commercial_card_id !== i.comId.toLowerCase()) ||
        (previous.goalfy_administrative_card_id && previous.goalfy_administrative_card_id !== i.admId.toLowerCase())
      ) conflict("cartao_administrativo_incompativel");
      const history = await tx.query<RecordedStatusHistory>(
        `SELECT occurred_at AS "occurredAt", origin, to_status AS "toStatus"
         FROM proposal_status_history
         WHERE proposal_id=$1
         AND occurred_at >= date_trunc('minute', $2::timestamptz)`,
        [previous.id, occurred],
      );
      if (hasStatusHistoryOrderConflict(history.rows, recentMovements.rows, incoming))
        conflict("movimentacao_antiga");
      if (!acceptsProposalRevision(previous.status))
        conflict("status_proposta_incompativel");
      // When a tied event is allowed, the current proposal must still have
      // the status produced by the most advanced recorded predecessor.
      if (recentMovements.rows.length) {
        const tiedStatus = recentMovements.rows.some(
          (movement) => movement.stageName === "issuance_pending",
        ) ? pendingProposalStatus : awaiting;
        if (previous.status !== tiedStatus)
          conflict("status_proposta_incompativel");
      }
      const policy = await tx.query(
        "SELECT id FROM policies WHERE proposal_id=$1",
        [previous.id],
      );
      if (policy.rows.length) conflict("proposta_ja_possui_apolice");
    }
    if (!("client" in input)) {
      // A status-only event cannot establish an administrative card binding.
      if (!previous) conflict("proposta_nao_encontrada");
      const initial = await tx.query(
        `SELECT id FROM integration_events
         WHERE source=$1 AND status='processado' AND kind='data_proposal'
         AND payload->'integration'->>'enterprise'=$2
         AND payload->'integration'->>'admId'=$3
         AND payload->'integration'->>'opportunityId'=$4
         AND payload->'integration'->>'comId'=$5
         AND payload->'integration'->>'externalId'=$6
         AND payload->'integration'->>'product'=$7
         AND payload->'proposal'->>'proposalNumber'=$8 LIMIT 1`,
        [source, i.enterprise, i.admId, i.opportunityId, i.comId,
          i.externalId, i.product, input.proposal.proposalNumber],
      );
      if (!initial.rows.length) conflict("proposta_existente_sem_vinculo_goalfy");

      await tx.query(
        "UPDATE proposals SET goalfy_commercial_card_id=$2,goalfy_administrative_card_id=$3 WHERE id=$1",
        [previous.id, i.comId, i.admId],
      );
      await tx.query(
        "UPDATE opportunities SET goalfy_commercial_card_id=$2 WHERE id=$1 AND goalfy_commercial_card_id IS NULL",
        [i.opportunityId, i.comId],
      );
      const status = input.proposal.status;
      const reason = input.proposal.status === pendingProposalStatus
        ? pendingReasonText(input.proposal)
        : null;
      await tx.query(
        "UPDATE proposals SET status=$2,status_reason=$3,updated_at=now() WHERE id=$1",
        [previous.id, status, reason],
      );
      if (input.proposal.status === pendingProposalStatus) {
        await tx.query(
          `INSERT INTO proposal_product_details (proposal_id,product,fields)
           VALUES ($1,$2,$3::jsonb) ON CONFLICT (proposal_id) DO UPDATE SET
           fields=proposal_product_details.fields || EXCLUDED.fields`,
          [previous.id, i.product, JSON.stringify({
            pendingReasons: input.proposal.reasons,
            pendingObservations: input.proposal.observations,
          })],
        );
      } else if (status === canceledProposalStatus || status === refusedProposalStatus) {
        // Previous pending reasons remain in history, not on the active proposal.
        await tx.query(
          `UPDATE proposal_product_details
           SET fields=fields - 'pendingReasons' - 'pendingObservations'
           WHERE proposal_id=$1`,
          [previous.id],
        );
      }
      await tx.query(
        `INSERT INTO proposal_status_history (proposal_id,from_status,to_status,origin,occurred_at,reason)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [previous.id, previous.status, status, source, occurred, reason],
      );
      await tx.query(
        "UPDATE integration_events SET status='processado',processed_at=now() WHERE id=$1",
        [event.rows[0].id],
      );
      await tx.query("COMMIT");
      return { status: "atualizado" as const, proposalId: previous.id, clientId: scope.client_id };
    }

    const { client: c, proposal: p, asset, participants, coverages, productDetails } = input;
    const contracts = await tx.query<{ insurer_id: string; susep_id: string }>(
      `SELECT ei.id AS insurer_id, s.id AS susep_id
       FROM enterprise_insurers ei JOIN insurers n ON n.id=ei.insurer_id
       JOIN enterprise_insurer_suseps s ON s.enterprise_insurer_id=ei.id
       WHERE ei.enterprise_id=$1 AND upper(btrim(n.name))=upper(btrim($2))
       AND upper(btrim(s.code))=upper(btrim($3))`,
      [scope.enterprise_id, p.insurerName, p.susepCode],
    );
    const contract = resolveContractedInsurance(contracts.rows, p);
    // The authenticated, validated movement can correct populated values.
    // A null from the normalizer is not proof of an intentional deletion.
    await applyProvidedFields(tx, "clients", "id", scope.client_id, {
      name: c.name,
      phone: c.phone,
      email: c.email,
      birth_date: c.birthDate,
      sex: c.sex,
      birth_country: c.birthCountry,
      profession: c.profession,
      monthly_income_range: c.monthlyIncomeRange,
      address: c.address,
      address_number: c.addressNumber,
      address_complement: c.addressComplement,
      neighborhood: c.neighborhood,
      city: c.city,
      state: c.state,
      zip_code: c.zipCode,
    });
    let assetId: string;
    if (asset.kind === "EQUIPMENT") {
      const equipment = asset.equipment;
      type EquipmentIdentity = {
        id: string;
        kind: string;
        equipment_type: string | null;
        serial_number: string | null;
      };
      // A later revision may complete an IMEI that was missing in this proposal.
      // A new proposal with no IMEI never matches on model, name or phone.
      const linked = previous
        ? (await tx.query<EquipmentIdentity>(
            `SELECT a.id,a.kind,e.equipment_type,e.serial_number
             FROM proposal_assets pa JOIN client_assets a ON a.id=pa.asset_id
             LEFT JOIN asset_equipment e ON e.asset_id=a.id
             WHERE pa.proposal_id=$1 AND a.client_id=$2`,
            [previous.id, scope.client_id],
          )).rows
        : [];
      const matches = equipment.serialNumber
        ? (await tx.query<EquipmentIdentity>(
            `SELECT a.id,a.kind,e.equipment_type,e.serial_number
             FROM client_assets a JOIN asset_equipment e ON e.asset_id=a.id
             WHERE a.client_id=$1 AND a.kind='EQUIPMENT'
             AND regexp_replace(e.serial_number,'[[:space:].-]','','g')=$2`,
            [scope.client_id, equipment.serialNumber],
          )).rows
        : [];
      const resolution = resolveCellphoneAsset(equipment.serialNumber, linked, matches);
      if (resolution.action === "conflict") conflict(resolution.code);
      const values = {
        equipment_type: equipment.equipmentType,
        make: equipment.make,
        model: equipment.model,
        serial_number: equipment.serialNumber,
        owner_document: equipment.ownerDocument,
        acquired_at: equipment.acquiredAt,
        acquisition_value: equipment.acquisitionValue,
        market_value: equipment.marketValue,
      };
      if (resolution.action === "create") {
        const created = await tx.query<{ id: string }>(
          "INSERT INTO client_assets (client_id,kind,label) VALUES ($1,'EQUIPMENT',$2) RETURNING id",
          [scope.client_id, asset.label],
        );
        assetId = created.rows[0].id;
        const entries = Object.entries(values);
        await tx.query(
          `INSERT INTO asset_equipment (asset_id,${entries.map(([k]) => k).join(",")}) VALUES ($1,${entries.map((_, j) => `$${j + 2}`).join(",")})`,
          [assetId, ...entries.map(([, val]) => val ?? null)],
        );
      } else {
        assetId = resolution.id;
        await applyProvidedFields(tx, "asset_equipment", "asset_id", assetId, values);
        await tx.query(
          "UPDATE client_assets SET label=$2,updated_at=now() WHERE id=$1 AND label IS DISTINCT FROM $2",
          [assetId, asset.label],
        );
      }
    } else {
      const v = asset.vehicle;
      const matches = await tx.query<{
        id: string;
        plate: string | null;
        chassis: string | null;
      }>(
        `SELECT a.id,v.plate,v.chassis FROM client_assets a JOIN asset_vehicles v ON v.asset_id=a.id
         WHERE a.client_id=$1 AND a.kind='VEHICLE' AND (
           ($2::text IS NOT NULL AND upper(regexp_replace(v.plate,'[^a-zA-Z0-9]','','g'))=$2)
           OR ($3::text IS NOT NULL AND upper(regexp_replace(v.chassis,'[^a-zA-Z0-9]','','g'))=$3))`,
        [scope.client_id, v.plate, v.chassis],
      );
      if (matches.rows.length > 1) conflict("veiculo_ambiguo");
      const match = matches.rows[0];
      const norm = (value: string) =>
        value.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
      if (
        match &&
        ((v.plate && match.plate && norm(match.plate) !== v.plate) ||
          (v.chassis && match.chassis && norm(match.chassis) !== v.chassis))
      )
        conflict("identidade_veiculo_incompativel");
      const values = {
        description: v.description,
        make: v.make,
        model: v.model,
        fipe_code: v.fipeCode,
        plate: v.plate,
        chassis: v.chassis,
        manufacture_year: v.manufactureYear,
        model_year: v.modelYear,
        passenger_capacity: v.passengerCapacity,
        fuel: v.fuel,
        category: v.category,
        transmission: v.transmission,
        usage_type: v.usageType,
        overnight_zip_code: v.overnightZipCode,
      };
      assetId = match?.id ?? "";
      if (!assetId) {
        const created = await tx.query<{ id: string }>(
          "INSERT INTO client_assets (client_id,kind,label) VALUES ($1,'VEHICLE',$2) RETURNING id",
          [scope.client_id, asset.label],
        );
        assetId = created.rows[0].id;
        const entries = Object.entries(values);
        await tx.query(
          `INSERT INTO asset_vehicles (asset_id,${entries.map(([k]) => k).join(",")}) VALUES ($1,${entries.map((_, j) => `$${j + 2}`).join(",")})`,
          [assetId, ...entries.map(([, val]) => val ?? null)],
        );
      } else {
        await applyProvidedFields(
          tx,
          "asset_vehicles",
          "asset_id",
          assetId,
          values,
        );
        await tx.query(
          "UPDATE client_assets SET label=$2,updated_at=now() WHERE id=$1 AND label IS DISTINCT FROM $2",
          [assetId, asset.label],
        );
      }
    }
    const proposalValues = [
      i.opportunityId,
      scope.client_id,
      p.proposalNumber,
      p.quoteNumber,
      contract.insurerId,
      contract.susepId,
      p.planName,
      p.requestedOn ? p.requestedOn + "T00:00:00-03:00" : null,
      p.startsOn,
      p.endsOn,
      p.operationType,
      p.bonusClass,
      p.grossPremium,
      p.netPremium,
      p.insuredPaymentMethod,
      p.insuredPaymentInstallments,
      source,
      sourceId,
    ];
    let proposalId = previous?.id;
    if (proposalId) {
      const links = await tx.query<{ asset_id: string }>(
        "SELECT asset_id FROM proposal_assets WHERE proposal_id=$1",
        [proposalId],
      );
      if (links.rows.some((link) => link.asset_id !== assetId))
        conflict("proposta_vinculada_a_outro_bem");
      await tx.query(
        `UPDATE proposals SET quote_number=COALESCE($4,quote_number),
         contracted_enterprise_insurer_id=$5,contracted_susep_id=$6,plan_name=COALESCE($7,plan_name),
         requested_at=COALESCE($8::timestamptz,requested_at),starts_on=COALESCE($9::date,starts_on),
         ends_on=COALESCE($10::date,ends_on),operation_type=COALESCE($11,operation_type),
         bonus_class=COALESCE($12,bonus_class),gross_premium=COALESCE($13::numeric,gross_premium),
         net_premium=COALESCE($14::numeric,net_premium),insured_payment_method=COALESCE($15,insured_payment_method),
         insured_payment_installments=COALESCE($16::integer,insured_payment_installments),
         status='aguardando_apolice',status_reason=NULL,updated_at=now()
         WHERE opportunity_id=$1 AND client_id=$2 AND proposal_number=$3 AND source_system=$17 AND source_external_id=$18 AND id=$19`,
        [...proposalValues, proposalId],
      );
    } else {
      const created = await tx.query<{ id: string }>(
        `INSERT INTO proposals (opportunity_id,client_id,proposal_number,quote_number,
         contracted_enterprise_insurer_id,contracted_susep_id,plan_name,requested_at,starts_on,ends_on,
         operation_type,bonus_class,gross_premium,net_premium,insured_payment_method,insured_payment_installments,
         source_system,source_external_id,status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19) RETURNING id`,
        [...proposalValues, awaiting],
      );
      proposalId = created.rows[0].id;
    }
    await tx.query(
      "UPDATE proposals SET goalfy_commercial_card_id=$2,goalfy_administrative_card_id=$3 WHERE id=$1",
      [proposalId, i.comId, i.admId],
    );
    await tx.query(
      "UPDATE opportunities SET goalfy_commercial_card_id=$2 WHERE id=$1 AND goalfy_commercial_card_id IS NULL",
      [i.opportunityId, i.comId],
    );
    await tx.query(
      `INSERT INTO proposal_assets (proposal_id,client_id,asset_id,relation_type,asset_snapshot)
       VALUES ($1,$2,$3,'segurado',$4::jsonb)
       ON CONFLICT (proposal_id,asset_id,relation_type) DO UPDATE SET asset_snapshot=EXCLUDED.asset_snapshot`,
      [proposalId, scope.client_id, assetId, JSON.stringify(asset)],
    );
    // A normalized movement is the complete proposal snapshot for these collections.
    await tx.query("DELETE FROM proposal_participants WHERE proposal_id=$1", [
      proposalId,
    ]);
    for (const participant of participants) {
      await tx.query(
        `INSERT INTO proposal_participants (proposal_id,client_id,role,name_snapshot,document_snapshot,details_snapshot)
         VALUES ($1,$2,$3,$4,$5,$6::jsonb)`,
        [
          proposalId,
          scope.client_id,
          participant.role,
          participant.nameSnapshot,
          participant.documentSnapshot,
          JSON.stringify(participant.detailsSnapshot),
        ],
      );
    }
    await tx.query("DELETE FROM proposal_coverages WHERE proposal_id=$1", [
      proposalId,
    ]);
    for (const coverage of coverages) {
      await tx.query(
        `INSERT INTO proposal_coverages (proposal_id,description,insured_limit,deductible,premium,extra_details)
         VALUES ($1,$2,$3,$4,$5,$6::jsonb)`,
        [
          proposalId,
          coverage.description,
          coverage.insuredLimit,
          coverage.deductible,
          coverage.premium,
          JSON.stringify(coverage.extraDetails),
        ],
      );
    }
    await tx.query(
      `INSERT INTO proposal_product_details (proposal_id,product,fields)
       VALUES ($1,$2,$3::jsonb) ON CONFLICT (proposal_id) DO UPDATE SET
       product=EXCLUDED.product, fields=(proposal_product_details.fields - 'pendingReasons' - 'pendingObservations') || jsonb_strip_nulls(EXCLUDED.fields)`,
      [proposalId, i.product, JSON.stringify({ ...productDetails, ...contract.snapshot })],
    );
    await tx.query(
      `INSERT INTO proposal_status_history (proposal_id,from_status,to_status,origin,occurred_at,reason)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [
        proposalId,
        previous?.status ?? null,
        awaiting,
        source,
        occurred,
        previous?.status === pendingProposalStatus
          ? "Pendência regularizada pelo Goalfy"
          : previous ? "Dados da proposta atualizados pelo Goalfy" : null,
      ],
    );
    await tx.query(
      "UPDATE integration_events SET status='processado',processed_at=now() WHERE id=$1",
      [event.rows[0].id],
    );
    await tx.query("COMMIT");
    return {
      status: previous ? ("atualizado" as const) : ("criado" as const),
      proposalId,
      assetId,
      clientId: scope.client_id,
    };
  } catch (error) {
    await tx.query("ROLLBACK");
    throw error;
  } finally {
    tx.release();
  }
}
