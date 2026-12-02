-- Бүтээгчийн түвшин (админ оноодог) ба түр зогсоолт — админы «Бүтээгчид» хуудас
ALTER TABLE creator_applications ADD COLUMN IF NOT EXISTS level varchar(16) NOT NULL DEFAULT 'starter';
ALTER TABLE creator_applications ADD COLUMN IF NOT EXISTS is_suspended boolean NOT NULL DEFAULT false;
