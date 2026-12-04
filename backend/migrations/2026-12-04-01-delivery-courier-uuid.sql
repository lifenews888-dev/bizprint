-- Хүргэгчийн id нь хэрэглэгчийн UUID — өмнө нь integer байсан тул хэн ч оноогддоггүй, хөлс ордоггүй байв.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'delivery' AND column_name = 'courier_id' AND data_type = 'integer'
  ) THEN
    ALTER TABLE delivery ALTER COLUMN courier_id TYPE varchar USING courier_id::varchar;
  END IF;
END $$;
CREATE INDEX IF NOT EXISTS delivery_courier_idx ON delivery (courier_id);
