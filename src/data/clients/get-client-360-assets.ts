import "server-only";

import { eq } from "drizzle-orm";

import { db } from "@/src/db";
import {
  assetBikesTable,
  assetEquipmentTable,
  assetPetsTable,
  assetPropertiesTable,
  assetVehiclesTable,
  clientAssetsTable,
  policiesTable,
  proposalAssetsTable,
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
): Promise<Client360Asset[]> => {
  await requirePageAccess(PAGE_ACCESS.administrative);

  const [assets, policyRows] = await Promise.all([
    db
      .select({
        id: clientAssetsTable.id,
        kind: clientAssetsTable.kind,
        label: clientAssetsTable.label,
        externalReference: clientAssetsTable.externalReference,
        vehicleCategory: assetVehiclesTable.category,
        vehiclePlate: assetVehiclesTable.plate,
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
      .where(eq(clientAssetsTable.clientId, clientId)),
    db
      .select({
        assetId: proposalAssetsTable.assetId,
        policyId: policiesTable.id,
        status: policiesTable.status,
        startsOn: policiesTable.startsOn,
        endsOn: policiesTable.endsOn,
      })
      .from(proposalAssetsTable)
      .innerJoin(
        policiesTable,
        eq(policiesTable.proposalId, proposalAssetsTable.proposalId),
      )
      .where(eq(proposalAssetsTable.clientId, clientId)),
  ]);

  const today = currentDateInBrazil();
  const activePolicyIds = new Map<string, Set<string>>();

  for (const policy of policyRows) {
    if (
      ACTIVE_POLICY_STATUSES.has(policy.status.toLowerCase()) &&
      policy.startsOn &&
      policy.endsOn &&
      policy.startsOn <= today &&
      policy.endsOn >= today
    ) {
      const ids = activePolicyIds.get(policy.assetId) ?? new Set<string>();
      ids.add(policy.policyId);
      activePolicyIds.set(policy.assetId, ids);
    }
  }

  return assets.map((asset) => {
    const group = classifyAsset(
      asset.kind,
      asset.vehicleCategory,
      asset.equipmentType,
    );

    const description =
      [
        asset.vehiclePlate,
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
    };
  });
};
