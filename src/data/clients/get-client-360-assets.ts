import "server-only";

import { and, desc, eq, inArray, ne } from "drizzle-orm";

import { db } from "@/src/db";
import {
  assetBikesTable,
  assetEquipmentTable,
  assetPetsTable,
  assetPropertiesTable,
  assetVehiclesTable,
  clientAssetsTable,
  policiesTable,
  policyEndorsementsTable,
  proposalAssetsTable,
  proposalsTable,
} from "@/src/db/schema";
import { PAGE_ACCESS, requirePageAccess } from "@/src/lib/require-page-access";

export type ClientAssetGroup =
  | "CELULARES"
  | "VEICULOS"
  | "MOTOS"
  | "BIKES"
  | "PORTATEIS"
  | "IMOVEIS"
  | "PETS"
  | "OUTROS";

export interface Client360Asset {
  id: string;
  group: ClientAssetGroup;
  name: string;
  description: string | null;
  insured: boolean;
  activePolicyCount: number;
  proposalCount: number;
  policyCount: number;
  endorsementCount: number;
  latestProposal: {
    number: string | null;
    status: string;
    grossPremium: string | null;
    startsOn: string | null;
    endsOn: string | null;
  } | null;
}

const ACTIVE_POLICY_STATUSES = new Set(["emitida", "ativa", "vigente"]);

const currentDateInBrazil = () => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const get = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? "";

  return [get("year"), get("month"), get("day")].join("-");
};

const classifyAsset = (
  kind: string,
  vehicleCategory: string | null,
  equipmentType: string | null,
): ClientAssetGroup => {
  if (kind === "BIKE") return "BIKES";
  if (kind === "PROPERTY") return "IMOVEIS";
  if (kind === "PET") return "PETS";

  if (kind === "EQUIPMENT") {
    return /CELULAR|SMARTPHONE|TELEFONE|IPHONE/i.test(equipmentType ?? "")
      ? "CELULARES"
      : "PORTATEIS";
  }

  if (kind === "VEHICLE") {
    return /MOTO|MOTOCICLETA|CICLOMOTOR|SCOOTER/i.test(
      vehicleCategory ?? "",
    )
      ? "MOTOS"
      : "VEICULOS";
  }

  return "OUTROS";
};

export const getClient360Assets = async (
  clientId: string,
  { includeVehicles = true, onlyNonTabular = false }: { includeVehicles?: boolean; onlyNonTabular?: boolean } = {},
): Promise<Client360Asset[]> => {
  await requirePageAccess(PAGE_ACCESS.administrative);

  const assetFilter = onlyNonTabular
    ? inArray(clientAssetsTable.kind, ["PET", "OTHER"])
    : includeVehicles
      ? undefined
      : ne(clientAssetsTable.kind, "VEHICLE");

  const [assets, policyRows, proposalRows] = await Promise.all([
    db
      .select({
        id: clientAssetsTable.id,
        kind: clientAssetsTable.kind,
        label: clientAssetsTable.label,
        externalReference: clientAssetsTable.externalReference,
        vehicleCategory: assetVehiclesTable.category,
        vehiclePlate: assetVehiclesTable.plate,
        vehicleModelYear: assetVehiclesTable.modelYear,
        vehicleDescription: assetVehiclesTable.description,
        equipmentType: assetEquipmentTable.equipmentType,
        equipmentMake: assetEquipmentTable.make,
        equipmentModel: assetEquipmentTable.model,
        equipmentSerial: assetEquipmentTable.serialNumber,
        bikeMake: assetBikesTable.make,
        bikeModel: assetBikesTable.model,
        bikeSerial: assetBikesTable.serialNumber,
        propertyAddress: assetPropertiesTable.address,
        propertyNumber: assetPropertiesTable.number,
        petName: assetPetsTable.name,
      })
      .from(clientAssetsTable)
      .leftJoin(
        assetVehiclesTable,
        eq(assetVehiclesTable.assetId, clientAssetsTable.id),
      )
      .leftJoin(
        assetEquipmentTable,
        eq(assetEquipmentTable.assetId, clientAssetsTable.id),
      )
      .leftJoin(
        assetBikesTable,
        eq(assetBikesTable.assetId, clientAssetsTable.id),
      )
      .leftJoin(
        assetPropertiesTable,
        eq(assetPropertiesTable.assetId, clientAssetsTable.id),
      )
      .leftJoin(
        assetPetsTable,
        eq(assetPetsTable.assetId, clientAssetsTable.id),
      )
      .where(and(eq(clientAssetsTable.clientId, clientId), assetFilter)),
    db
      .select({
        assetId: proposalAssetsTable.assetId,
        policyId: policiesTable.id,
        endorsementId: policyEndorsementsTable.id,
        status: policiesTable.status,
        startsOn: policiesTable.startsOn,
        endsOn: policiesTable.endsOn,
      })
      .from(proposalAssetsTable)
      .innerJoin(
        clientAssetsTable,
        eq(clientAssetsTable.id, proposalAssetsTable.assetId),
      )
      .innerJoin(
        policiesTable,
        eq(policiesTable.proposalId, proposalAssetsTable.proposalId),
      )
      .leftJoin(
        policyEndorsementsTable,
        eq(policyEndorsementsTable.policyId, policiesTable.id),
      )
      .where(and(eq(proposalAssetsTable.clientId, clientId), assetFilter)),
    db
      .select({
        assetId: proposalAssetsTable.assetId,
        proposalId: proposalsTable.id,
        number: proposalsTable.proposalNumber,
        status: proposalsTable.status,
        grossPremium: proposalsTable.grossPremium,
        startsOn: proposalsTable.startsOn,
        endsOn: proposalsTable.endsOn,
      })
      .from(proposalAssetsTable)
      .innerJoin(
        clientAssetsTable,
        eq(clientAssetsTable.id, proposalAssetsTable.assetId),
      )
      .innerJoin(
        proposalsTable,
        eq(proposalsTable.id, proposalAssetsTable.proposalId),
      )
      .where(and(eq(proposalAssetsTable.clientId, clientId), assetFilter))
      .orderBy(desc(proposalsTable.createdAt), desc(proposalsTable.id)),
  ]);

  const today = currentDateInBrazil();
  const activePolicyIds = new Map<string, Set<string>>();
  const policyIds = new Map<string, Set<string>>();
  const endorsementIds = new Map<string, Set<string>>();
  const proposalIds = new Map<string, Set<string>>();

  const addId = (
    groupedIds: Map<string, Set<string>>,
    assetId: string,
    id: string,
  ) => {
    const ids = groupedIds.get(assetId) ?? new Set<string>();
    ids.add(id);
    groupedIds.set(assetId, ids);
  };

  for (const policy of policyRows) {
    addId(policyIds, policy.assetId, policy.policyId);
    if (policy.endorsementId) {
      addId(endorsementIds, policy.assetId, policy.endorsementId);
    }
    if (
      ACTIVE_POLICY_STATUSES.has(policy.status.toLowerCase()) &&
      policy.startsOn &&
      policy.endsOn &&
      policy.startsOn <= today &&
      policy.endsOn >= today
    ) {
      addId(activePolicyIds, policy.assetId, policy.policyId);
    }
  }

  const latestProposals = new Map<
    string,
    NonNullable<Client360Asset["latestProposal"]>
  >();

  for (const proposal of proposalRows) {
    addId(proposalIds, proposal.assetId, proposal.proposalId);
    if (!latestProposals.has(proposal.assetId)) {
      latestProposals.set(proposal.assetId, {
        number: proposal.number,
        status: proposal.status,
        grossPremium: proposal.grossPremium,
        startsOn: proposal.startsOn,
        endsOn: proposal.endsOn,
      });
    }
  }

  return assets.map((asset) => {
    const group = classifyAsset(
      asset.kind,
      asset.vehicleCategory,
      asset.equipmentType,
    );

    const vehicleDescription = [
      asset.vehiclePlate ? `Placa ${asset.vehiclePlate}` : null,
      asset.vehicleModelYear ? `Ano ${asset.vehicleModelYear}` : null,
    ]
      .filter(Boolean)
      .join(" · ");

    const description =
      [
        asset.kind === "VEHICLE" ? vehicleDescription : null,
        asset.vehicleDescription,
        asset.equipmentSerial,
        [asset.equipmentMake, asset.equipmentModel].filter(Boolean).join(" "),
        asset.bikeSerial,
        [asset.bikeMake, asset.bikeModel].filter(Boolean).join(" "),
        [asset.propertyAddress, asset.propertyNumber]
          .filter(Boolean)
          .join(", "),
        asset.petName,
        asset.externalReference,
      ].find((value) => Boolean(value?.trim())) ?? null;

    const activePolicyCount = activePolicyIds.get(asset.id)?.size ?? 0;

    return {
      id: asset.id,
      group,
      name: asset.label,
      description: description || null,
      insured: activePolicyCount > 0,
      activePolicyCount,
      proposalCount: proposalIds.get(asset.id)?.size ?? 0,
      policyCount: policyIds.get(asset.id)?.size ?? 0,
      endorsementCount: endorsementIds.get(asset.id)?.size ?? 0,
      latestProposal: latestProposals.get(asset.id) ?? null,
    };
  });
};
