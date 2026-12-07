-- Каталогийн жилийн дугаар: жил бүр эцэслэж (түгжиж, хэвлэлийн PDF архивлах), дараагийн жилийн дугаарыг
-- өмнөхөөс (бараа, оролцогч, код) үүсгэнэ. Нэг цувралын дугаарууд series_id-ээр холбогдоно.
ALTER TABLE catalogs ADD COLUMN IF NOT EXISTS series_id uuid;
ALTER TABLE catalogs ADD COLUMN IF NOT EXISTS edition_year integer;
ALTER TABLE catalogs ADD COLUMN IF NOT EXISTS finalized_at timestamptz;
ALTER TABLE catalogs ADD COLUMN IF NOT EXISTS final_pdf text NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS ix_catalogs_series ON catalogs (series_id);

-- Загвар өөрчлөлтийн бүртгэл (төлбөртэй үйлчилгээ): нүүр, шинэчлэл, бүрэн шинэ загвар
CREATE TABLE IF NOT EXISTS catalog_design_changes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  catalog_id uuid NOT NULL REFERENCES catalogs(id) ON DELETE CASCADE,
  kind varchar(16) NOT NULL,                 -- cover | refresh | full
  note text NOT NULL DEFAULT '',
  price numeric(14,2) NOT NULL DEFAULT 0,
  status varchar(12) NOT NULL DEFAULT 'open', -- open | invoiced | paid | cancelled
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ix_catalog_design_changes_catalog ON catalog_design_changes (catalog_id, created_at DESC);
