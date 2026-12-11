-- Which interface control a ui_interaction event records (a short slug such as "kiosk-start").
-- Additive and nullable: existing events are unchanged.
ALTER TABLE "InteractionEvent" ADD COLUMN "target" TEXT;
CREATE INDEX "InteractionEvent_organizationId_name_occurredAt_idx" ON "InteractionEvent"("organizationId", "name", "occurredAt");
