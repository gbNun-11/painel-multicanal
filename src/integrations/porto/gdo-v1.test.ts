import assert from "node:assert/strict";
import { test } from "node:test";

import { adaptPortoOpportunity } from "./adapter";
import { getPortoOpportunityExternalId } from "./identity";
import { portoOpportunitiesResponseSchema, portoOpportunitySchema } from "./schema";
import { sanitizePortoSourcePayload } from "./source-payload";

const lead = {
  id: "00000000-0000-4000-8000-000000000001",
  idOpportunitySql: null,
  susep: null,
  client: {
    name: "CLIENTE TESTE",
    document: "00000000000",
    phoneContact: { cellPhone: "11900000000" },
    birthDate: null,
  },
  product: { id: "143", name: "Porto Seguro Celular", model: "Celular teste", modelYear: "", equipmentValue: null },
  temperature: "Super Quente",
  temperatureCode: "454640000",
  createdDate: "2026-12-11T13:00:00",
  origin: { id: "35", name: "HUB - Simulador" },
  address: { zipCode: "02180000", state: "SP" },
  program: "390260000",
  status: "Abandono pendente em tela de pagamento",
};
const page = { content: [lead], totalElements: 6, number: 0, size: 5, numberOfElements: 1, totalPages: 2, last: false };
const parseLead = (raw: unknown) => portoOpportunitySchema.parse(portoOpportunitiesResponseSchema.parse(raw).itens[0]);

test("GDO v1 preserva UUID, documento, produto e total", () => {
  const response = portoOpportunitiesResponseSchema.parse(page);
  const item = portoOpportunitySchema.parse(response.itens[0]);
  assert.equal(response.totalPaginacao, 6);
  assert.equal(getPortoOpportunityExternalId(item), lead.id);
  assert.equal(item.cpfCnpjCliente, lead.client.document);
  assert.equal(item.codigoProduto, "143");
  assert.equal(item.telefoneContato?.telefoneCelular, lead.client.phoneContact.cellPhone);
  assert.equal(item.contatoEstado, "SP");
  assert.equal(item.susep, null);
  assert.deepEqual(item.portoGdoV1, lead);
});

test("contrato legado da extensão e ID SQL continuam compatíveis", () => {
  const item = parseLead({ ...page, content: [{ ...lead, idOpportunitySql: "12345" }] });
  const legacy = { itens: [item], totalPaginacao: 6 };
  assert.equal(getPortoOpportunityExternalId(parseLead(legacy)), "12345");
  assert.equal(portoOpportunitiesResponseSchema.parse(legacy).totalPaginacao, 6);
});

test("registro inválido não elimina os demais registros da página", () => {
  const response = portoOpportunitiesResponseSchema.parse({ content: [lead, { ...lead, client: {} }], totalElements: 2 });
  assert.equal(portoOpportunitySchema.safeParse(response.itens[0]).success, true);
  assert.equal(portoOpportunitySchema.safeParse(response.itens[1]).success, false);
});

test("paginação inválida e documento numérico não são aceitos", () => {
  assert.equal(portoOpportunitiesResponseSchema.safeParse({ ...page, numberOfElements: 2 }).success, false);
  assert.equal(portoOpportunitiesResponseSchema.safeParse({ ...page, totalElements: -1 }).success, false);
  const response = portoOpportunitiesResponseSchema.parse({ content: [{ ...lead, client: { ...lead.client, document: 123 } }], totalElements: 1 });
  assert.equal(portoOpportunitySchema.safeParse(response.itens[0]).success, false);
});

test("página vazia não gera oportunidades", () => {
  assert.deepEqual(portoOpportunitiesResponseSchema.parse({ content: [], totalElements: 0, totalPages: 0, number: 0, numberOfElements: 0, size: 5, last: true }).itens, []);
});

test("adaptador preserva classificação e remove dados de sessão do payload", () => {
  const item = parseLead({ ...page, content: [{ ...lead, program: "390260001", metadata: { PSSessionCOL: "redacted-example", access_token: "redacted-example" } }] });
  const options = { enterpriseInsurerId: "empresa", susepId: "susep", externalId: lead.id, productCodeId: "produto", product: "CELULAR" };
  const result = adaptPortoOpportunity(item, options);
  assert.equal(result.opportunity.salesModel, "VINCULO");
  assert.equal(result.client.document, lead.client.document);
  assert.equal(result.opportunity.modelYear, null);
  assert.equal(adaptPortoOpportunity(item, { ...options, salesModelOverride: "CONTINGENCIA" }).opportunity.salesModel, "CONTINGENCIA");
  const serialized = JSON.stringify(result.opportunity.sourcePayload);
  assert.equal(serialized.includes("PSSessionCOL"), false);
  assert.equal(serialized.includes("access_token"), false);
  assert.equal(JSON.stringify(sanitizePortoSourcePayload({ nested: { smsession: "redacted-example" } })).includes("redacted-example"), false);
});
