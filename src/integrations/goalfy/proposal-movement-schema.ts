import { z } from "zod";

import { resolveDocument } from "@/src/utils/documents";

import { isCellphoneEquipmentType, isValidImei } from "./cellphone-asset-identity";

const text = z.string().trim().min(1).max(4000);
const nullableText = text.nullable();
const optionalText = nullableText.optional();
const date = z.iso.date().nullable();
const money = z.string().regex(/^\d{1,16}\.\d{2}$/).nullable();
const year = z.number().int().min(1886).max(9999).nullable();
const zip = z.string().regex(/^\d{8}$/).nullable();
export const proposalIntegrationSchema = z.strictObject({
  source: z.literal("GOALFY"),
  event: z.literal("card_moved"),
  enterprise: z.enum(["ICX", "INRI"]),
  admId: z.uuid(),
  comId: z.uuid(),
  opportunityId: z.uuid(),
  externalId: text,
  stageName: z.literal("data_proposal"),
  occurredAt: z.iso.datetime({ offset: true }),
  idempotencyKey: z.string().min(1).max(512),
  product: z.enum(["AUTOMOVEL", "MOTO", "AUTOMOVEL BONIFICACAO", "CELULAR"]),
});

const vehicleProposalMovementObject = z.strictObject({
  integration: proposalIntegrationSchema.extend({
    product: z.enum(["AUTOMOVEL", "MOTO", "AUTOMOVEL BONIFICACAO"]),
  }),
  client: z.strictObject({
    name: text, personType: z.enum(["PF", "PJ"]), document: text,
    phone: z.string().regex(/^\d{8,15}$/).nullable(),
    email: nullableText, birthDate: date, sex: nullableText,
    birthCountry: nullableText, profession: nullableText,
    monthlyIncomeRange: nullableText, address: nullableText,
    addressNumber: optionalText, addressComplement: nullableText,
    neighborhood: nullableText, city: nullableText,
    state: z.string().regex(/^[A-Z]{2}$/).nullable(), zipCode: zip,
  }),
  proposal: z.strictObject({
    proposalNumber: text, quoteNumber: nullableText, insurerName: text,
    susepCode: text, planName: nullableText, requestedOn: date,
    startsOn: date, endsOn: date, operationType: nullableText,
    bonusClass: nullableText, grossPremium: money, netPremium: money,
    insuredPaymentMethod: nullableText,
    insuredPaymentInstallments: z.number().int().positive().max(1000).nullable(),
  }),
  asset: z.strictObject({
    kind: z.literal("VEHICLE"), label: text,
    vehicle: z.strictObject({
      description: text, make: optionalText, model: optionalText,
      fipeCode: z.string().regex(/^\d{6}-\d$/).nullable().optional(),
      plate: z.string().regex(/^[A-Z0-9]{7}$/).nullable(),
      chassis: z.string().regex(/^[A-Z0-9]{5,30}$/).nullable(),
      manufactureYear: year, modelYear: year,
      passengerCapacity: z.number().int().positive().max(1000).nullable(),
      fuel: nullableText, category: nullableText,
      transmission: optionalText, usageType: optionalText,
      overnightZipCode: zip.optional(),
    }),
  }),
  participants: z.array(z.strictObject({
    role: z.literal("condutor_principal"), nameSnapshot: text,
    documentSnapshot: z.string().regex(/^\d{11}$/).nullable(),
    detailsSnapshot: z.strictObject({ birthDate: date }),
  })).max(1),
  coverages: z.array(z.strictObject({
    description: text, insuredLimit: money, deductible: money, premium: money,
    extraDetails: z.strictObject({
      group: nullableText, limitDescription: nullableText,
      deductibleDescription: nullableText, premiumDescription: nullableText,
    }),
  })).max(200),
  productDetails: z.strictObject({
    negotiatedCommissionPercent: z.string().regex(/^\d{1,3}(\.\d{1,4})?$/)
      .refine((v) => Number(v) <= 100).nullable(),
    validityDescription: nullableText, observations: nullableText,
    region: optionalText,
  }),
});

type CommonMovement = Pick<z.infer<typeof vehicleProposalMovementObject>, "client" | "proposal"> & {
  integration: z.infer<typeof proposalIntegrationSchema>;
};
type AddIssue = (path: string[], message: string) => void;

function validateCommon(value: CommonMovement, issue: AddIssue) {
  const { integration: i, client, proposal: p } = value;
  const doc = resolveDocument(client.document);
  if (!doc || doc.personType !== client.personType || doc.document !== client.document)
    issue(["client", "document"], "Documento incompatível ou inválido.");
  if (i.idempotencyKey !== [i.enterprise, i.admId, i.stageName, i.occurredAt].join(":"))
    issue(["integration", "idempotencyKey"], "Identificador do evento incompatível.");
  if (p.startsOn && p.endsOn && p.startsOn > p.endsOn)
    issue(["proposal", "endsOn"], "Vigência inválida.");
}

export const proposalMovementSchema = vehicleProposalMovementObject.superRefine((value, ctx) => {
  const issue: AddIssue = (path, message) =>
    ctx.addIssue({ code: "custom", path, message });
  validateCommon(value, issue);
  if (!value.asset.vehicle.plate && !value.asset.vehicle.chassis)
    issue(["asset", "vehicle"], "Placa ou chassi obrigatório.");
});

const equipmentSchema = z.strictObject({
  equipmentType: text.refine(isCellphoneEquipmentType, "Tipo de equipamento incompatível."),
  make: text, model: text,
  serialNumber: z.string().refine(isValidImei, "IMEI inválido.").nullable(),
  ownerDocument: nullableText.refine(
    (value) => value === null || resolveDocument(value)?.document === value,
    "Documento do proprietário inválido.",
  ),
  acquiredAt: date,
  acquisitionValue: money,
  marketValue: money,
});

export const cellphoneProposalMovementSchema = z.strictObject({
  ...vehicleProposalMovementObject.shape,
  integration: proposalIntegrationSchema.extend({ product: z.literal("CELULAR") }),
  asset: z.strictObject({
    kind: z.literal("EQUIPMENT"),
    label: text,
    equipment: equipmentSchema,
  }),
  participants: z.array(z.strictObject({
    role: z.literal("usuario_aparelho"),
    nameSnapshot: text,
    documentSnapshot: z.string().regex(/^\d{11}$/).nullable(),
    detailsSnapshot: z.strictObject({ adult: z.boolean().nullable() }),
  })).max(1),
  productDetails: vehicleProposalMovementObject.shape.productDetails.extend({
    deviceAge: nullableText,
    insuredPhone: z.string().regex(/^\d{8,15}$/).nullable(),
    usagePurpose: nullableText,
    hasOtherInsurance: z.boolean().nullable(),
  }),
}).superRefine((value, ctx) => {
  validateCommon(value, (path, message) => ctx.addIssue({ code: "custom", path, message }));
});

export type ProposalMovement = z.infer<typeof proposalMovementSchema>;
export type CellphoneProposalMovement = z.infer<typeof cellphoneProposalMovementSchema>;
