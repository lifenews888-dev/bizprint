-- Нээлттэй дизайны бриф (/brief) — захиалгаас өмнө хэрэглэгчийн санааг цуглуулна.
CREATE TABLE IF NOT EXISTS design_briefs (
  id               uuid         PRIMARY KEY DEFAULT gen_random_uuid(),
  code             varchar(20)  NOT NULL,
  customer_id      uuid         NULL,
  name             varchar(120) NOT NULL,
  phone            varchar(40)  NOT NULL,
  email            varchar(160) NULL,
  company          varchar(160) NULL,
  product          varchar(80)  NOT NULL,
  size             varchar(120) NULL,
  quantity         int          NULL,
  deadline         date         NULL,
  audience         text         NULL,
  liked_styles     jsonb        NOT NULL DEFAULT '[]',
  disliked_styles  jsonb        NOT NULL DEFAULT '[]',
  sliders          jsonb        NOT NULL DEFAULT '{}',
  colors           jsonb        NOT NULL DEFAULT '[]',
  text_content     text         NULL,
  reference_links  text         NULL,
  notes            text         NULL,
  files            jsonb        NOT NULL DEFAULT '[]',
  status           varchar(20)  NOT NULL DEFAULT 'new',
  admin_note       text         NULL,
  created_at       timestamp    NOT NULL DEFAULT now(),
  updated_at       timestamp    NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS "IDX_design_briefs_code" ON design_briefs (code);
CREATE INDEX IF NOT EXISTS "IDX_design_briefs_status_created" ON design_briefs (status, created_at DESC);
