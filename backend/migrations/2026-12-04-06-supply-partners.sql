-- Нийлүүлэгч, тоног төхөөрөмж түрээслүүлэгч түнш:
--   supply_partners — түнш (цаас/винил/бэх нийлүүлэгч, машин түрээслүүлэгч эсвэл хоёулаа)
--   supply_items    — түншийн бараа, тоног төхөөрөмж (үнэ, нэгж, үлдэгдэл)
--   supply_requests — BizPrint-ийн худалдан авалт / түрээсийн захиалга (үйлдвэрт хүргэх, захиалгын өртөгт шингэнэ)
CREATE TABLE IF NOT EXISTS supply_partners (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id varchar(64),
  kind varchar(12) NOT NULL DEFAULT 'material',          -- material | equipment | both
  company_name varchar(200) NOT NULL,
  contact_name varchar(120),
  phone varchar(40),
  email varchar(160),
  address varchar(500),
  note text,
  status varchar(12) NOT NULL DEFAULT 'pending',          -- pending | active | suspended
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_supply_partners_user ON supply_partners (user_id) WHERE user_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS supply_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id uuid NOT NULL REFERENCES supply_partners(id) ON DELETE CASCADE,
  kind varchar(12) NOT NULL,                              -- material | equipment
  category varchar(40) NOT NULL,
  name varchar(200) NOT NULL,
  unit varchar(20) NOT NULL,
  price numeric(14,2) NOT NULL DEFAULT 0,
  stock_qty numeric(14,2),
  specs text,
  location varchar(200),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_supply_items_partner ON supply_items (partner_id);

CREATE TABLE IF NOT EXISTS supply_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id uuid NOT NULL REFERENCES supply_partners(id),
  item_id uuid REFERENCES supply_items(id) ON DELETE SET NULL,
  kind varchar(12) NOT NULL,
  item_name varchar(200) NOT NULL,
  unit varchar(20) NOT NULL,
  qty numeric(14,2) NOT NULL,
  unit_price numeric(14,2) NOT NULL,
  total numeric(14,2) NOT NULL,
  order_id varchar(64),                                   -- аль захиалгад зориулсан (ашгийн тооцоонд зардал болно)
  vendor_id varchar(64),                                  -- аль түнш үйлдвэрт хүргэх
  deliver_to varchar(500),
  needed_by date,
  rent_from date,
  rent_to date,
  note text,
  partner_note text,
  status varchar(12) NOT NULL DEFAULT 'requested',        -- requested | accepted | delivered | paid | rejected | cancelled
  requested_by varchar(64),
  paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_supply_requests_partner ON supply_requests (partner_id, status);
CREATE INDEX IF NOT EXISTS idx_supply_requests_order ON supply_requests (order_id) WHERE order_id IS NOT NULL;
