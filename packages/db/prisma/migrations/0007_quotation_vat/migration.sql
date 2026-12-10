-- VAT rate per quotation (UAE standard 5%, or 0% for zero-rated).
ALTER TABLE "quotation" ADD COLUMN "vatRate" NUMERIC(5,2) NOT NULL DEFAULT 5;
