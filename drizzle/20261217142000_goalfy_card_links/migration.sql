ALTER TABLE "opportunities" ADD COLUMN "goalfy_commercial_card_id" uuid;--> statement-breakpoint
ALTER TABLE "proposals" ADD COLUMN "goalfy_commercial_card_id" uuid;--> statement-breakpoint
ALTER TABLE "proposals" ADD COLUMN "goalfy_administrative_card_id" uuid;--> statement-breakpoint
-- Recover only a unique pair from matching, successfully processed proposal events.
WITH evidence AS (
  SELECT p.id,
    lower(ev.payload->'integration'->>'comId') AS com_id,
    lower(ev.payload->'integration'->>'admId') AS adm_id
  FROM proposals p
  JOIN opportunities o ON o.id=p.opportunity_id AND o.client_id=p.client_id
  JOIN enterprise_insurers ei ON ei.id=o.enterprise_insurer_id
  JOIN integration_events ev ON ev.source='GOALFY' AND ev.status='processado' AND ev.kind='data_proposal'
    AND ev.payload->'integration'->>'opportunityId'=o.id::text
    AND ev.payload->'integration'->>'externalId'=o.external_id
    AND ev.payload->'integration'->>'product'=o.product
    AND ev.payload->'proposal'->>'proposalNumber'=p.proposal_number
    AND p.source_external_id=concat_ws(':',ev.payload->'integration'->>'enterprise',ev.payload->'integration'->>'admId',p.proposal_number)
  WHERE p.source_system='GOALFY'
    AND ((ei.enterprise_id='edb3add7-39a0-4389-a298-ceb2febb0404'::uuid AND ev.payload->'integration'->>'enterprise'='ICX')
      OR (ei.enterprise_id='2bf1065a-36fd-49a1-9ac6-c68c40c6d22d'::uuid AND ev.payload->'integration'->>'enterprise'='INRI'))
    AND ev.payload->'integration'->>'comId' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    AND ev.payload->'integration'->>'admId' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
), unique_evidence AS (
  SELECT id, min(com_id)::uuid AS com_id, min(adm_id)::uuid AS adm_id
  FROM evidence GROUP BY id HAVING count(DISTINCT (com_id,adm_id))=1
)
UPDATE proposals p SET goalfy_commercial_card_id=e.com_id, goalfy_administrative_card_id=e.adm_id
FROM unique_evidence e WHERE p.id=e.id;--> statement-breakpoint
WITH evidence AS (
  SELECT opportunity_id, min(goalfy_commercial_card_id::text)::uuid AS card_id
  FROM proposals WHERE goalfy_commercial_card_id IS NOT NULL
  GROUP BY opportunity_id HAVING count(DISTINCT goalfy_commercial_card_id)=1
)
UPDATE opportunities o SET goalfy_commercial_card_id=e.card_id
FROM evidence e WHERE o.id=e.opportunity_id AND o.goalfy_commercial_card_id IS NULL;
