-- Нэрийн хуудасны засагддаг загвар: текстгүй дэвсгэр (нүүр, ар) + байрлуулсан талбарууд (JSON).
-- Хэрэглэгч сайт дээр мэдээллээ бөглөж, хэвлэлд бэлэн PDF автоматаар гарна (frontend/lib/bizcard).
CREATE TABLE IF NOT EXISTS bizcard_designs (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code         varchar(40) UNIQUE NOT NULL,
  name         text NOT NULL,
  category     varchar(60) NOT NULL DEFAULT 'Энгийн',
  tags         text[] NOT NULL DEFAULT '{}',
  design       jsonb NOT NULL,
  thumb_url    text,
  legacy_code  varchar(20),
  is_active    boolean NOT NULL DEFAULT false,
  sort_order   int NOT NULL DEFAULT 100,
  created_by   text,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS bizcard_designs_active_idx ON bizcard_designs (is_active, sort_order);
