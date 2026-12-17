import { z } from "zod";

import { resolveDocument } from "@/src/utils/documents";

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
  product: z.enum(["AUTOMOVEL", "MOTO", "AUTOMOVEL BONIFICACAO"]),
});

export const proposalMovementSchema = z.strictObject({
  integration: proposalIntegrationSchema,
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
}).superRefine((value, ctx) => {
  const { integration: i, client, proposal: p, asset } = value;
  const issue = (path: string[], message: string) =>
    ctx.addIssue({ code: "custom", path, message });
  const doc = resolveDocument(client.document);
  if (!doc || doc.personType !== client.personType || doc.document !== client.document)
    issue(["client", "document"], "Documento incompatível ou inválido.");
  if (i.idempotencyKey !== [i.enterprise, i.admId, i.stageName, i.occurredAt].join(":"))
    issue(["integration", "idempotencyKey"], "Identificador do evento incompatível.");
  if (!asset.vehicle.plate && !asset.vehicle.chassis)
    issue(["asset", "vehicle"], "Placa ou chassi obrigatório.");
  if (p.startsOn && p.endsOn && p.startsOn > p.endsOn)
    issue(["proposal", "endsOn"], "Vigência inválida.");
});

export type ProposalMovement = z.infer<typeof proposalMovementSchema>;
