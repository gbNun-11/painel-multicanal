import { z } from "zod";

import { proposalIntegrationSchema } from "./proposal-movement-schema";

export const canceledProposalStatus = "proposta_cancelada";

export const proposalCanceledMovementSchema = z.strictObject({
  integration: proposalIntegrationSchema.extend({
    stageName: z.literal("proposal_canceled"),
  }),
  proposal: z.strictObject({
    proposalNumber: z.string().trim().min(1).max(4000),
    status: z.literal(canceledProposalStatus),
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

export type ProposalCanceledMovement = z.infer<typeof proposalCanceledMovementSchema>;
