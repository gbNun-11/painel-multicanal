import { createHash, timingSafeEqual } from "node:crypto";

import { NextRequest, NextResponse } from "next/server";

import { proposalCanceledMovementSchema } from "@/src/integrations/goalfy/proposal-canceled-movement";
import { cellphoneProposalMovementSchema, proposalMovementSchema } from "@/src/integrations/goalfy/proposal-movement-schema";
import { proposalPendingMovementSchema } from "@/src/integrations/goalfy/proposal-pending-movement";
import { proposalRefusedMovementSchema } from "@/src/integrations/goalfy/proposal-refused-movement";
import {
  MovementConflict,
  persistProposalMovement,
} from "@/src/services/goalfy/persist-proposal-movement";

export const runtime = "nodejs";

const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

const digest = (value: string) => createHash("sha256").update(value).digest();
const MAX_BYTES = 256 * 1024;

async function readBody(request: NextRequest): Promise<unknown> {
  const reader = request.body?.getReader();
  if (!reader) throw new Error("json_invalido");
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BYTES) {
        await reader.cancel();
        throw new Error("payload_muito_grande");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

export async function POST(request: NextRequest) {
  const secret = process.env.GOALFY_MOVEMENTS_API_KEY?.trim();
  if (!secret || secret.length < 32)
    return json({ error: "integracao_nao_configurada" }, 503);
  const supplied = request.headers.get("authorization") ?? "";
  if (!timingSafeEqual(digest(supplied), digest("Bearer " + secret))) {
    return json({ error: "nao_autorizado" }, 401);
  }
  if (
    request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !==
    "application/json"
  )
    return json({ error: "content_type_invalido" }, 415);
  let body: unknown;
  try {
    body = await readBody(request);
  } catch (error) {
    return error instanceof Error && error.message === "payload_muito_grande"
      ? json({ error: "payload_muito_grande" }, 413)
      : json({ error: "json_invalido" }, 400);
  }
  // n8n sends one normalized item. Also accept its one-element array wrapper.
  const item: unknown = Array.isArray(body) && body.length === 1 ? body[0] : body;
  const integration =
    item && typeof item === "object" && "integration" in item
      ? item.integration
      : null;
  const stageName =
    integration && typeof integration === "object" && "stageName" in integration
      ? integration.stageName
      : null;
  const product =
    integration && typeof integration === "object" && "product" in integration
      ? integration.product
      : null;
  const schema =
    stageName === "issuance_pending"
      ? proposalPendingMovementSchema
      : stageName === "proposal_canceled"
        ? proposalCanceledMovementSchema
        : stageName === "proposal_refused"
          ? proposalRefusedMovementSchema
          : product === "CELULAR"
            ? cellphoneProposalMovementSchema
            : proposalMovementSchema;
  const parsed = schema.safeParse(item);
  if (!parsed.success)
    return json(
      {
        error: "payload_invalido",
        fields: parsed.error.issues.map((issue) => issue.path.join(".")),
      },
      422,
    );
  try {
    const result = await persistProposalMovement(parsed.data);
    return json(
      { success: true, ...result },
      result.status === "criado" ? 201 : 200,
    );
  } catch (error) {
    if (error instanceof MovementConflict)
      return json({ error: error.code }, 409);
    // Never log request body, CPF or SQL parameter values.
    console.error("[GOALFY MOVEMENTS] Falha de persistência", {
      code:
        error && typeof error === "object" && "code" in error
          ? error.code
          : "internal",
    });
    return json({ error: "falha_persistencia" }, 500);
  }
}
