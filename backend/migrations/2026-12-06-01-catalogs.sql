-- Каталог үүсгэгч: үйлчлүүлэгч брэнд, бүтээгдэхүүнээ оруулахад каталог автоматаар
-- (хэвлэлд бэлэн PDF + bizprint.mn/c/<slug> вэб линк) үүснэ. Нэг мөрөнд бүх өгөгдөл (jsonb).
CREATE TABLE IF NOT EXISTS catalogs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id varchar(64) NOT NULL,
  slug varchar(80) NOT NULL,
  title varchar(200) NOT NULL DEFAULT 'Каталог',
  brand jsonb NOT NULL DEFAULT '{}'::jsonb,        -- нэр, лого, өнгө, утас, хаяг, танилцуулга
  products jsonb NOT NULL DEFAULT '[]'::jsonb,     -- [{id, sku, name, price, category, description, image, unit}]
  settings jsonb NOT NULL DEFAULT '{}'::jsonb,     -- загвар, хэмжээ, үнэ харуулах эсэх
  status varchar(12) NOT NULL DEFAULT 'draft',     -- draft | published
  views integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_catalogs_slug ON catalogs (slug);
CREATE INDEX IF NOT EXISTS ix_catalogs_user ON catalogs (user_id, updated_at DESC);
