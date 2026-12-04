-- Үйлдвэрийн бодит үнэ: захиалгын хэсэг бүрт үйлдвэрт төлөх дүн (дүрмээр эсвэл админ гараар)
ALTER TABLE order_vendor_groups ADD COLUMN IF NOT EXISTS cost_amount numeric(14,2);
ALTER TABLE order_vendor_groups ADD COLUMN IF NOT EXISTS cost_source varchar(12);
