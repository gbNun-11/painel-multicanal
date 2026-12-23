import { z } from "zod";

import { proposalIntegrationSchema } from "./proposal-movement-schema";

export const refusedProposalStatus = "proposta_recusada";

export const proposalRefusedMovementSchema = z.strictObject({
  integration: proposalIntegrationSchema.extend({
    stageName: z.literal("proposal_refused"),
  }),
  proposal: z.strictObject({
    proposalNumber: z.string().trim().min(1).max(4000),
    status: z.literal(refusedProposalStatus),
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

export type ProposalRefusedMovement = z.infer<typeof proposalRefusedMovementSchema>;
