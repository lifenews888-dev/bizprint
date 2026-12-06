-- Каталогоос ирсэн захиалга / үнийн санал: худалдан авагч нийтэлсэн каталог дээр бараа сонгоод
-- нэр, утсаа үлдээнэ → каталогийн эзэн самбартаа харж, холбогдоно.
CREATE TABLE IF NOT EXISTS catalog_inquiries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  catalog_id uuid NOT NULL REFERENCES catalogs(id) ON DELETE CASCADE,
  kind varchar(10) NOT NULL DEFAULT 'order',      -- order | quote
  name varchar(120) NOT NULL,
  phone varchar(40) NOT NULL,
  email varchar(120) NOT NULL DEFAULT '',
  note text NOT NULL DEFAULT '',
  items jsonb NOT NULL DEFAULT '[]'::jsonb,       -- [{id, sku, name, qty, price, unit}]
  total numeric(14,2),
  status varchar(12) NOT NULL DEFAULT 'new',      -- new | contacted | done | cancelled
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ix_catalog_inquiries_catalog ON catalog_inquiries (catalog_id, created_at DESC);
