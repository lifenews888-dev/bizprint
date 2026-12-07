-- Нийтийн каталогийн үйлдлүүд (статистик): үзэлт, бараа нээсэн, жагсаалтад нэмсэн, хуваалцсан, PDF, залгасан.
-- Хувийн мэдээлэл хадгалахгүй — visitor нь хөтчид үүссэн санамсаргүй таних тэмдэг.
CREATE TABLE IF NOT EXISTS catalog_events (
  id bigserial PRIMARY KEY,
  catalog_id uuid NOT NULL REFERENCES catalogs(id) ON DELETE CASCADE,
  kind varchar(16) NOT NULL,
  product_id varchar(40) NOT NULL DEFAULT '',
  visitor varchar(40) NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ix_catalog_events_catalog ON catalog_events (catalog_id, created_at DESC);
