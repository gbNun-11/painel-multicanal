ALTER TABLE "proposals" ADD COLUMN "contracted_enterprise_insurer_id" uuid;
--> statement-breakpoint
ALTER TABLE "proposals" ADD COLUMN "contracted_susep_id" uuid;
--> statement-breakpoint
ALTER TABLE "proposals" ADD CONSTRAINT "proposals_contracted_insurer_fk" FOREIGN KEY ("contracted_enterprise_insurer_id") REFERENCES "enterprise_insurers"("id") ON DELETE RESTRICT;
--> statement-breakpoint
ALTER TABLE "proposals" ADD CONSTRAINT "proposals_contracted_susep_fk" FOREIGN KEY ("contracted_susep_id","contracted_enterprise_insurer_id") REFERENCES "enterprise_insurer_suseps"("id","enterprise_insurer_id") ON DELETE RESTRICT;
--> statement-breakpoint
ALTER TABLE "proposals" ADD CONSTRAINT "proposals_contracted_pair_check" CHECK (("contracted_enterprise_insurer_id" IS NULL AND "contracted_susep_id" IS NULL) OR ("contracted_enterprise_insurer_id" IS NOT NULL AND "contracted_susep_id" IS NOT NULL));
--> statement-breakpoint
CREATE INDEX "proposals_contracted_insurer_idx" ON "proposals" ("contracted_enterprise_insurer_id");
--> statement-breakpoint
CREATE INDEX "proposals_contracted_susep_idx" ON "proposals" ("contracted_susep_id");
