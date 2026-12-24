import "server-only";

import { and, desc, eq, inArray, or } from "drizzle-orm";

import { db } from "@/src/db";
import {
  assetBikesTable,
  assetEquipmentTable,
  assetPetsTable,
  assetPropertiesTable,
  assetVehiclesTable,
  clientAssetsTable,
  documentFilesTable,
  documentLinksTable,
  enterpriseInsurersTable,
  insurersTable,
  policiesTable,
  policyCoveragesTable,
  proposalAssetsTable,
  proposalCoveragesTable,
  proposalParticipantsTable,
  proposalProductDetailsTable,
  proposalsTable,
  proposalStatusHistoryTable,
  susepsTable,
} from "@/src/db/schema";
import { isCellphoneEquipmentType } from "@/src/integrations/goalfy/cellphone-asset-identity";
import { PAGE_ACCESS, requirePageAccess } from "@/src/lib/require-page-access";

interface AssetField {
  label: string;
  value: string;
}

export const getClientAssetInfo = async (
  clientId: string,
  assetId: string,
) => {
  await requirePageAccess(PAGE_ACCESS.administrative);

  const [row] = await db
    .select({
      asset: clientAssetsTable,
      vehicle: assetVehiclesTable,
      bike: assetBikesTable,
      equipment: assetEquipmentTable,
      property: assetPropertiesTable,
      pet: assetPetsTable,
    })
    .from(clientAssetsTable)
    .leftJoin(
      assetVehiclesTable,
      eq(assetVehiclesTable.assetId, clientAssetsTable.id),
    )
    .leftJoin(assetBikesTable, eq(assetBikesTable.assetId, clientAssetsTable.id))
    .leftJoin(
      assetEquipmentTable,
      eq(assetEquipmentTable.assetId, clientAssetsTable.id),
    )
    .leftJoin(
      assetPropertiesTable,
      eq(assetPropertiesTable.assetId, clientAssetsTable.id),
    )
    .leftJoin(assetPetsTable, eq(assetPetsTable.assetId, clientAssetsTable.id))
    .where(
      and(
        eq(clientAssetsTable.id, assetId),
        eq(clientAssetsTable.clientId, clientId),
      ),
    )
    .limit(1);

  if (!row) return null;

  const fields: AssetField[] = [];
  const add = (label: string, value: string | number | null | undefined) => {
    if (value === null || value === undefined || String(value).trim() === "") {
      return;
    }
    fields.push({ label, value: String(value) });
  };

  const isCellphone = row.asset.kind === "EQUIPMENT" &&
    isCellphoneEquipmentType(row.equipment?.equipmentType);

  if (row.vehicle) {
    const vehicleField = (label: string, value: string | number | null) =>
      fields.push({ label, value: value == null || String(value).trim() === "" ? "Não informado" : String(value) });
    vehicleField("Descrição", row.vehicle.description);
    vehicleField("Marca", row.vehicle.make);
    vehicleField("Modelo", row.vehicle.model);
    vehicleField("Ano de fabricação", row.vehicle.manufactureYear);
    vehicleField("Ano do modelo", row.vehicle.modelYear);
    vehicleField("Código FIPE", row.vehicle.fipeCode);
    vehicleField("Passageiros", row.vehicle.passengerCapacity);
    vehicleField("Combustível", row.vehicle.fuel);
    vehicleField("Transmissão", row.vehicle.transmission);
    vehicleField("Utilização", row.vehicle.usageType);
    vehicleField("CEP de pernoite", row.vehicle.overnightZipCode);
    vehicleField("Categoria", row.vehicle.category);
    vehicleField("Placa", row.vehicle.plate);
    vehicleField("Chassi", row.vehicle.chassis);
  } else if (!isCellphone) {
    add("Identificação", row.asset.label);
    add("Referência externa", row.asset.externalReference);
    add("Situação do cadastro", row.asset.status);
  }

  if (row.bike) {
    add("Tipo de bicicleta", row.bike.kind);
    add("Marca", row.bike.make);
    add("Modelo", row.bike.model);
    add("Número de série", row.bike.serialNumber);
    add("Data de aquisição", row.bike.acquiredAt);
    add("Valor de aquisição", row.bike.acquisitionValue);
  }

  if (row.equipment && isCellphone) {
    const cellphoneField = (label: string, value: string | null) =>
      fields.push({ label, value: value?.trim() || "Não informado" });
    const formatMoney = (value: string | null) => value === null
      ? null
      : new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(Number(value));
    cellphoneField("Tipo de equipamento", row.equipment.equipmentType);
    cellphoneField("Marca", row.equipment.make);
    cellphoneField("Modelo", row.equipment.model);
    cellphoneField("IMEI", row.equipment.serialNumber);
    cellphoneField("Valor do aparelho", formatMoney(row.equipment.marketValue));
    cellphoneField("Data de aquisição", row.equipment.acquiredAt?.split("-").reverse().join("/") ?? null);
    add("Valor de aquisição", formatMoney(row.equipment.acquisitionValue));
    add("CPF/CNPJ do proprietário", row.equipment.ownerDocument);
  } else if (row.equipment) {
    add("Tipo de equipamento", row.equipment.equipmentType);
    add("Marca", row.equipment.make);
    add("Modelo", row.equipment.model);
    add("Número de série", row.equipment.serialNumber);
    add("CPF/CNPJ do proprietário", row.equipment.ownerDocument);
    add("Data de aquisição", row.equipment.acquiredAt);
    add("Valor de aquisição", row.equipment.acquisitionValue);
    add("Valor de mercado", row.equipment.marketValue);
  }

  if (row.property) {
    add("Uso do imóvel", row.property.usageType);
    add("Tipo de construção", row.property.buildingType);
    add("CEP", row.property.zipCode);
    add("Logradouro", row.property.address);
    add("Número", row.property.number);
    add("Complemento", row.property.complement);
    add("Bairro", row.property.neighborhood);
    add("Cidade", row.property.city);
    add("UF", row.property.state);
    add("Valor do imóvel", row.property.propertyValue);
  }

  if (row.pet) {
    add("Nome", row.pet.name);
    add("Espécie", row.pet.species);
    add("Raça", row.pet.breed);
    add("Sexo", row.pet.sex);
    add("Nascimento", row.pet.birthDate);
    add("Microchip", row.pet.microchip);
  }

  return { name: row.asset.label, fields };
};

export const getClientAssetDetail = async (
  clientId: string,
  assetId: string,
  proposalId: string,
) => {
  const item = await getClientAssetInfo(clientId, assetId);
  if (!item) return null;

  const proposals = await db
    .select({
      id: proposalsTable.id,
      proposalNumber: proposalsTable.proposalNumber,
      quoteNumber: proposalsTable.quoteNumber,
      status: proposalsTable.status,
      statusReason: proposalsTable.statusReason,
      planName: proposalsTable.planName,
      contractedInsurerName: insurersTable.name,
      contractedSusepCode: susepsTable.code,
      requestedAt: proposalsTable.requestedAt,
      bonusClass: proposalsTable.bonusClass,
      product: proposalProductDetailsTable.product,
      productDetails: proposalProductDetailsTable.fields,
      operationType: proposalsTable.operationType,
      startsOn: proposalsTable.startsOn,
      endsOn: proposalsTable.endsOn,
      grossPremium: proposalsTable.grossPremium,
      netPremium: proposalsTable.netPremium,
      paymentMethod: proposalsTable.insuredPaymentMethod,
      paymentInstallments: proposalsTable.insuredPaymentInstallments,
      createdAt: proposalsTable.createdAt,
      policyId: policiesTable.id,
      policyNumber: policiesTable.policyNumber,
      policyStatus: policiesTable.status,
      policyStartsOn: policiesTable.startsOn,
      policyEndsOn: policiesTable.endsOn,
      policyGrossPremium: policiesTable.grossPremium,
    })
    .from(proposalAssetsTable)
    .innerJoin(
      proposalsTable,
      eq(proposalAssetsTable.proposalId, proposalsTable.id),
    )
    .leftJoin(
      enterpriseInsurersTable,
      eq(enterpriseInsurersTable.id, proposalsTable.contractedEnterpriseInsurerId),
    )
    .leftJoin(insurersTable, eq(insurersTable.id, enterpriseInsurersTable.insurerId))
    .leftJoin(susepsTable, eq(susepsTable.id, proposalsTable.contractedSusepId))
    .leftJoin(
      proposalProductDetailsTable,
      eq(proposalProductDetailsTable.proposalId, proposalsTable.id),
    )
    .leftJoin(policiesTable, eq(policiesTable.proposalId, proposalsTable.id))
    .where(
      and(
        eq(proposalAssetsTable.clientId, clientId),
        eq(proposalAssetsTable.assetId, assetId),
        eq(proposalAssetsTable.proposalId, proposalId),
        eq(proposalsTable.clientId, clientId),
      ),
    )
    .orderBy(desc(proposalsTable.createdAt))
    .limit(1);
  if (!proposals.length) return null;

  const proposalIds = [...new Set(proposals.map((proposal) => proposal.id))];
  const policyIds = proposals
    .map((proposal) => proposal.policyId)
    .filter((id): id is string => id !== null);

  const [proposalCoverages, policyCoverages, statusHistory, documents, participants] =
    await Promise.all([
      proposalIds.length > 0
        ? db
            .select({
              id: proposalCoveragesTable.id,
              proposalId: proposalCoveragesTable.proposalId,
              description: proposalCoveragesTable.description,
              insuredLimit: proposalCoveragesTable.insuredLimit,
              deductible: proposalCoveragesTable.deductible,
              premium: proposalCoveragesTable.premium,
              extraDetails: proposalCoveragesTable.extraDetails,
            })
            .from(proposalCoveragesTable)
            .where(inArray(proposalCoveragesTable.proposalId, proposalIds))
        : Promise.resolve([]),
      policyIds.length > 0
        ? db
            .select({
              policyId: policyCoveragesTable.policyId,
              description: policyCoveragesTable.description,
              insuredLimit: policyCoveragesTable.insuredLimit,
              deductible: policyCoveragesTable.deductible,
              premium: policyCoveragesTable.premium,
            })
            .from(policyCoveragesTable)
            .where(inArray(policyCoveragesTable.policyId, policyIds))
        : Promise.resolve([]),
      proposalIds.length > 0
        ? db
            .select({
              proposalId: proposalStatusHistoryTable.proposalId,
              fromStatus: proposalStatusHistoryTable.fromStatus,
              toStatus: proposalStatusHistoryTable.toStatus,
              reason: proposalStatusHistoryTable.reason,
              occurredAt: proposalStatusHistoryTable.occurredAt,
            })
            .from(proposalStatusHistoryTable)
            .where(inArray(proposalStatusHistoryTable.proposalId, proposalIds))
            .orderBy(desc(proposalStatusHistoryTable.occurredAt))
        : Promise.resolve([]),
      proposalIds.length > 0 || policyIds.length > 0
        ? db
            .select({
              id: documentFilesTable.id,
              name: documentFilesTable.originalName,
              kind: documentLinksTable.kind,
            })
            .from(documentLinksTable)
            .innerJoin(
              documentFilesTable,
              eq(documentFilesTable.id, documentLinksTable.fileId),
            )
            .where(
              or(
                proposalIds.length > 0
                  ? inArray(documentLinksTable.proposalId, proposalIds)
                  : undefined,
                policyIds.length > 0
                  ? inArray(documentLinksTable.policyId, policyIds)
                  : undefined,
              ),
            )
        : Promise.resolve([]),
      proposalIds.length > 0
        ? db
            .select({
              id: proposalParticipantsTable.id,
              proposalId: proposalParticipantsTable.proposalId,
              role: proposalParticipantsTable.role,
              name: proposalParticipantsTable.nameSnapshot,
              document: proposalParticipantsTable.documentSnapshot,
              details: proposalParticipantsTable.detailsSnapshot,
            })
            .from(proposalParticipantsTable)
            .where(and(
              eq(proposalParticipantsTable.clientId, clientId),
              inArray(proposalParticipantsTable.proposalId, proposalIds),
            ))
        : Promise.resolve([]),
    ]);

  return {
    name: item.name,
    proposals,
    proposalCoverages,
    participants,
    policyCoverages,
    statusHistory,
    documents,
  };
};
