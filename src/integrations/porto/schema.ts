import { z } from "zod";

import { normalizeGdoLead } from "./gdo-v1";

const nullableTextSchema = z.string().nullish();

const nullableNumberLikeSchema = z.union([z.string(), z.number()]).nullish();

export const portoPhoneSchema = z
  .object({
    telefoneResidencial: nullableTextSchema,
    telefoneCelular: nullableTextSchema,
    telefoneComercial: nullableTextSchema,
  })
  .passthrough();

export const portoOpportunitySchema = z
  .object({
    idOportunidadeSql: nullableTextSchema,
    idOportunidadeDynamics: nullableTextSchema,

    idContatosTrabalhados: nullableTextSchema,
    susepTA: nullableTextSchema,
    susep: nullableTextSchema,
    idSiebel: nullableTextSchema,

    nomeCliente: z.string(),
    cpfCnpjCliente: z.string(),

    emailCliente: nullableTextSchema,
    nomeSocial: nullableTextSchema,
    tipoPessoa: nullableTextSchema,
    telefoneContato: portoPhoneSchema.nullish(),

    propensao: nullableTextSchema,
    codigoPropensao: nullableTextSchema,
    codigoProduto: nullableTextSchema,
    nomeProduto: nullableTextSchema,

    valorBem: nullableNumberLikeSchema,
    modelo: nullableTextSchema,
    modeloAno: nullableNumberLikeSchema,
    placa: nullableTextSchema,

    codigoOrigem: nullableTextSchema,
    nomeOrigem: nullableTextSchema,
    dataCriacao: nullableTextSchema,
    dataExpiracao: nullableTextSchema,
    observacoes: nullableTextSchema,
    dataNascimento: nullableTextSchema,
    razaoStatus: nullableTextSchema,

    contatoCidade: nullableTextSchema,
    contatoComplemento: nullableTextSchema,
    contatoBairro: nullableTextSchema,
    contatoNumero: nullableTextSchema,
    contatoEstado: nullableTextSchema,
    contatoCep: nullableTextSchema,
    contatoEndereco: nullableTextSchema,

    argumentacao: nullableTextSchema,
    programa: nullableTextSchema,
    codigoProdutoBCP: nullableTextSchema,
    codigoProdutoPai: nullableTextSchema,
    metadata: z.record(z.string(), z.unknown()).nullish(),
  })
  .passthrough();

const legacyResponseSchema = z
  .object({
    itens: z.array(z.unknown()),
    totalPaginacao: z.number().int().nonnegative(),
  })
  .passthrough();

const gdoV1ResponseSchema = z
  .object({
    content: z.array(z.unknown()),
    totalElements: z.number().int().nonnegative(),
    number: z.number().int().nonnegative().optional(),
    totalPages: z.number().int().nonnegative().optional(),
    numberOfElements: z.number().int().nonnegative().optional(),
    size: z.number().int().positive().optional(),
    last: z.boolean().optional(),
  })
  .refine(
    (page) =>
      page.totalElements >= page.content.length &&
      (page.numberOfElements === undefined ||
        page.numberOfElements === page.content.length) &&
      (page.size === undefined || page.content.length <= page.size),
    { message: "Paginação GDO inconsistente." },
  )
  .transform((page) => ({
    itens: page.content.map(normalizeGdoLead),
    totalPaginacao: page.totalElements,
  }));

// Ambas as rotas e o serviço de ingestão recebem o mesmo contrato interno.
// A extensão 0.8.8 continua enviando itens/totalPaginacao sem alterações.
export const portoOpportunitiesResponseSchema = z.union([
  legacyResponseSchema,
  gdoV1ResponseSchema,
]);

export type PortoOpportunity = z.infer<typeof portoOpportunitySchema>;

export type PortoOpportunitiesResponse = z.infer<
  typeof portoOpportunitiesResponseSchema
>;
