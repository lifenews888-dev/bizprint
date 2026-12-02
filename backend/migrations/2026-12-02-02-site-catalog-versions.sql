-- Сайтын каталог (албан үнийн жагсаалт)-ыг админ дээр засах: хувилбар бүр энд хадгалагдана.
-- Хамгийн сүүлийн мөр нь сайт, сагс, checkout, feed-ийн нэг эх сурвалж (backend/src/site-catalog).
CREATE TABLE IF NOT EXISTS site_catalog_versions (
  id          serial PRIMARY KEY,
  version     text NOT NULL,
  data        jsonb NOT NULL,
  note        text,
  created_by  text,
  created_at  timestamptz NOT NULL DEFAULT now()
);
