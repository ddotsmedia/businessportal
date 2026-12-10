-- Quotations are tenant-scoped and protected by row-level security.
CREATE TABLE "quotation" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "amount" NUMERIC(14,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'AED',
    "status" TEXT NOT NULL DEFAULT 'draft',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "quotation_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "quotation_tenantId_idx" ON "quotation"("tenantId");

ALTER TABLE "quotation" ADD CONSTRAINT "quotation_tenantId_fkey"
    FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "quotation" ADD CONSTRAINT "quotation_customerId_fkey"
    FOREIGN KEY ("customerId") REFERENCES "customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "quotation" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "quotation" FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation ON "quotation"
    USING ("tenantId" = current_setting('app.tenant_id', true))
    WITH CHECK ("tenantId" = current_setting('app.tenant_id', true));

GRANT SELECT, INSERT, UPDATE, DELETE ON "quotation" TO app_runtime;
