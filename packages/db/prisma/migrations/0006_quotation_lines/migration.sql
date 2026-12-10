-- Quotation lines are tenant-scoped and protected by row-level security.
CREATE TABLE "quotation_line" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "quotationId" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "quantity" NUMERIC(14,2) NOT NULL,
    "unitPrice" NUMERIC(14,2) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "quotation_line_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "quotation_line_tenantId_idx" ON "quotation_line"("tenantId");
CREATE INDEX "quotation_line_quotationId_idx" ON "quotation_line"("quotationId");

ALTER TABLE "quotation_line" ADD CONSTRAINT "quotation_line_tenantId_fkey"
    FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "quotation_line" ADD CONSTRAINT "quotation_line_quotationId_fkey"
    FOREIGN KEY ("quotationId") REFERENCES "quotation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "quotation_line" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "quotation_line" FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation ON "quotation_line"
    USING ("tenantId" = current_setting('app.tenant_id', true))
    WITH CHECK ("tenantId" = current_setting('app.tenant_id', true));

GRANT SELECT, INSERT, UPDATE, DELETE ON "quotation_line" TO app_runtime;
