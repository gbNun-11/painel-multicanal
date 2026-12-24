import { z } from "zod";

import { proposalIntegrationSchema } from "./proposal-movement-schema";

export const awaitingProposalStatus = "aguardando_apolice";
export const pendingProposalStatus = "pendencia_na_emissao";

export function acceptsProposalRevision(status: string) {
  return status === awaitingProposalStatus || status === pendingProposalStatus;
}

export const proposalPendingMovementSchema = z.strictObject({
  integration: proposalIntegrationSchema.extend({
    stageName: z.literal("issuance_pending"),
  }),
  proposal: z.strictObject({
    proposalNumber: z.string().trim().min(1).max(4000),
    status: z.literal(pendingProposalStatus),
    reasons: z.array(z.string().trim().min(1).max(500)).min(1).max(50)
      .refine((reasons) => new Set(reasons).size === reasons.length, "Motivos duplicados."),
    observations: z.string().trim().min(1).max(4000).nullable(),
  }),
}).superRefine(({ integration: i }, ctx) => {
  if (i.idempotencyKey !== [i.enterprise, i.admId, i.stageName, i.occurredAt].join(":")) {
    ctx.addIssue({
      code: "custom",
      path: ["integration", "idempotencyKey"],
      message: "Identificador do evento incompatível.",
    });
  }
});

export type ProposalPendingMovement = z.infer<typeof proposalPendingMovementSchema>;

export function pendingReasonText(proposal: ProposalPendingMovement["proposal"]) {
  return [
    ...proposal.reasons,
    ...(proposal.observations ? ["Observações: " + proposal.observations] : []),
  ].join("\n");
}
