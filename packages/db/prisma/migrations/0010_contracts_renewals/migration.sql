-- Contracts created from accepted quotations, renewal assets, and reminder rows.
CREATE TABLE "contract" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "quotationId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "amount" NUMERIC(14,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'AED',
    "startDate" TIMESTAMP(3) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'active',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "contract_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "contract_quotationId_key" ON "contract"("quotationId");
CREATE INDEX "contract_tenantId_idx" ON "contract"("tenantId");
ALTER TABLE "contract" ADD CONSTRAINT "contract_quotationId_fkey"
    FOREIGN KEY ("quotationId") REFERENCES "quotation"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "contract" ADD CONSTRAINT "contract_customerId_fkey"
    FOREIGN KEY ("customerId") REFERENCES "customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "contract" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "contract" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "contract"
    USING ("tenantId" = current_setting('app.tenant_id', true))
    WITH CHECK ("tenantId" = current_setting('app.tenant_id', true));
GRANT SELECT, INSERT, UPDATE ON "contract" TO app_runtime;

CREATE TABLE "renewal_asset" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "contractId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "renewalDate" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "renewal_asset_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "renewal_asset_tenantId_idx" ON "renewal_asset"("tenantId");
ALTER TABLE "renewal_asset" ADD CONSTRAINT "renewal_asset_contractId_fkey"
    FOREIGN KEY ("contractId") REFERENCES "contract"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "renewal_asset" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "renewal_asset" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "renewal_asset"
    USING ("tenantId" = current_setting('app.tenant_id', true))
    WITH CHECK ("tenantId" = current_setting('app.tenant_id', true));
GRANT SELECT, INSERT, UPDATE, DELETE ON "renewal_asset" TO app_runtime;

-- One reminder per asset, due date and offset (60, 30, 14, 7 days before renewal).
CREATE TABLE "renewal_reminder" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "assetId" TEXT NOT NULL,
    "dueDate" TIMESTAMP(3) NOT NULL,
    "offsetDays" INTEGER NOT NULL,
    "sentAt" TIMESTAMP(3),
    CONSTRAINT "renewal_reminder_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "renewal_reminder_assetId_dueDate_offsetDays_key" ON "renewal_reminder"("assetId", "dueDate", "offsetDays");
CREATE INDEX "renewal_reminder_tenantId_idx" ON "renewal_reminder"("tenantId");
ALTER TABLE "renewal_reminder" ADD CONSTRAINT "renewal_reminder_assetId_fkey"
    FOREIGN KEY ("assetId") REFERENCES "renewal_asset"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "renewal_reminder" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "renewal_reminder" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "renewal_reminder"
    USING ("tenantId" = current_setting('app.tenant_id', true))
    WITH CHECK ("tenantId" = current_setting('app.tenant_id', true));
GRANT SELECT, INSERT, UPDATE ON "renewal_reminder" TO app_runtime;
