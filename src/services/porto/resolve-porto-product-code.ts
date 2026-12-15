import "server-only";

import { and, eq } from "drizzle-orm";

import { db } from "@/src/db";
import { productCodesTable } from "@/src/db/schema";

/**
 * Resolve a variação dentro da seguradora E do produto lógico do multicanal.
 * Códigos podem se repetir entre AUTOMOVEL e MOTO.
 * Nunca escolhe uma variação arbitrariamente quando houver ambiguidade.
 */
export class PortoProductMappingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PortoProductMappingError";
  }
}

export const resolveProductCodeId = async (input: {
  insurerId: string;
  productId: string;
  code: string;
  portoName: string | null;
}): Promise<string> => {
  const code = input.code.trim().toUpperCase();
  if (!code) {
    throw new PortoProductMappingError("Código do produto ausente na oportunidade Porto.");
  }

  const mappings = await db
    .select({
      id: productCodesTable.id,
      name: productCodesTable.name,
    })
    .from(productCodesTable)
    .where(
      and(
        eq(productCodesTable.insurerId, input.insurerId),
        eq(productCodesTable.productId, input.productId),
        eq(productCodesTable.code, code),
        eq(productCodesTable.status, "ativo"),
      ),
    );

  if (mappings.length === 0) {
    throw new PortoProductMappingError(`Código ${code} sem variação cadastrada para o produto.`);
  }
  if (mappings.length === 1) {
    return mappings[0].id;
  }

  const normalizeName = (value: string) =>
    value.trim().replace(/\s+/g, " ").toLocaleUpperCase("pt-BR");
  const portoName = input.portoName?.trim();
  const matches = portoName
    ? mappings.filter(
        ({ name }) => normalizeName(name) === normalizeName(portoName),
      )
    : [];

  if (matches.length !== 1) {
    throw new PortoProductMappingError(
      `Código ${code} possui ${mappings.length} variações possíveis; ` +
        "nome informado pela Porto não identifica uma única variação.",
    );
  }
  return matches[0].id;
};
