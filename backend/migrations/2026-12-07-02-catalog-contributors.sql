-- Олон газраас бүрдэх каталог: эзэн загвараа батлаад оролцогч бүрт (дүүрэг, үйлдвэрлэгч, салбар)
-- нууц холбоос өгнө → тэд стандарт маягтаар өөрийн хэсгээ оруулж илгээнэ → эзэн баталсныг каталогт нэгтгэнэ.
CREATE TABLE IF NOT EXISTS catalog_contributors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  catalog_id uuid NOT NULL REFERENCES catalogs(id) ON DELETE CASCADE,
  token varchar(48) NOT NULL,
  name varchar(160) NOT NULL,                       -- оролцогчийн нэр (каталогт хэсгийн гарчиг болно)
  contact varchar(160) NOT NULL DEFAULT '',          -- эзэнд зориулсан тэмдэглэл: утас, хариуцагч
  status varchar(12) NOT NULL DEFAULT 'invited',     -- invited | submitted | approved | returned
  data jsonb NOT NULL DEFAULT '{}'::jsonb,           -- {profile:{name,about,phone,address,logo}, products:[…]}
  review_note text NOT NULL DEFAULT '',
  sort integer NOT NULL DEFAULT 0,
  submitted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_catalog_contributors_token ON catalog_contributors (token);
CREATE INDEX IF NOT EXISTS ix_catalog_contributors_catalog ON catalog_contributors (catalog_id, sort, created_at);
