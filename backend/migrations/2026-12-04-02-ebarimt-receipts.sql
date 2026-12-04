-- И-баримт (PosAPI 3.0): захиалга бүрийн НӨАТ-ын баримт. Холболт идэвхжээгүй үед «pending» болж хүлээнэ,
-- холбогдмогц автоматаар илгээгдэнэ.
CREATE TABLE IF NOT EXISTS ebarimt_receipts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL,
  buyer_type varchar(12) NOT NULL DEFAULT 'person',        -- person | company
  buyer_reg_no varchar(20),                                 -- байгууллагын регистр (B2B)
  buyer_tin varchar(20),                                    -- ТТД (регистрээс тодорхойлно)
  buyer_name varchar(200),
  receipt_type varchar(20) NOT NULL DEFAULT 'B2C_RECEIPT',
  total_amount numeric(14,2) NOT NULL DEFAULT 0,
  total_vat numeric(14,2) NOT NULL DEFAULT 0,
  total_city_tax numeric(14,2) NOT NULL DEFAULT 0,
  payload jsonb,
  status varchar(12) NOT NULL DEFAULT 'pending',            -- pending | sent | failed | returned | skipped
  ddtd varchar(64),                                         -- баримтын дугаар (PosAPI id)
  lottery varchar(32),
  qr_data text,
  receipt_date varchar(32),
  error text,
  attempts int NOT NULL DEFAULT 0,
  sent_at timestamptz,
  returned_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ebarimt_receipts_order_idx ON ebarimt_receipts (order_id);
CREATE INDEX IF NOT EXISTS ebarimt_receipts_status_idx ON ebarimt_receipts (status);
