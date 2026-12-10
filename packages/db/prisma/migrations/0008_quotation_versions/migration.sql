-- Immutable snapshots of a quotation taken when it is accepted.
CREATE TABLE "quotation_version" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "quotationId" TEXT NOT NULL,
    "versionNo" INTEGER NOT NULL,
    "amount" NUMERIC(14,2) NOT NULL,
    "vatRate" NUMERIC(5,2) NOT NULL,
    "snapshot" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "quotation_version_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "quotation_version_quotationId_versionNo_key" ON "quotation_version"("quotationId", "versionNo");
CREATE INDEX "quotation_version_tenantId_idx" ON "quotation_version"("tenantId");

ALTER TABLE "quotation_version" ADD CONSTRAINT "quotation_version_quotationId_fkey"
    FOREIGN KEY ("quotationId") REFERENCES "quotation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "quotation_version" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "quotation_version" FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation ON "quotation_version"
    USING ("tenantId" = current_setting('app.tenant_id', true))
    WITH CHECK ("tenantId" = current_setting('app.tenant_id', true));

GRANT SELECT, INSERT ON "quotation_version" TO app_runtime;

-- Snapshots are immutable: block UPDATE and DELETE for every role.
CREATE OR REPLACE FUNCTION quotation_version_immutable() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'quotation_version rows are immutable';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER quotation_version_no_update BEFORE UPDATE OR DELETE ON "quotation_version"
    FOR EACH ROW EXECUTE FUNCTION quotation_version_immutable();
