-- Secure share links for customers. Only a SHA-256 hash of the token is stored.
CREATE TABLE "quote_share_link" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "quotationId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "quote_share_link_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "quote_share_link_tokenHash_key" ON "quote_share_link"("tokenHash");
CREATE INDEX "quote_share_link_tenantId_idx" ON "quote_share_link"("tenantId");

ALTER TABLE "quote_share_link" ADD CONSTRAINT "quote_share_link_quotationId_fkey"
    FOREIGN KEY ("quotationId") REFERENCES "quotation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "quote_share_link" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "quote_share_link" FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation ON "quote_share_link"
    USING ("tenantId" = current_setting('app.tenant_id', true))
    WITH CHECK ("tenantId" = current_setting('app.tenant_id', true));

GRANT SELECT, INSERT, UPDATE ON "quote_share_link" TO app_runtime;
