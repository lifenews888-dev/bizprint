-- Эх бэлтгэлийн бриф: бүтээгдэхүүн тус бүрийн хариулт, байгууллагын мэдээлэл (details),
-- үнэгүй эсвэл үнэ тохиролцох ажил (scope).
ALTER TABLE design_briefs ADD COLUMN IF NOT EXISTS details jsonb NOT NULL DEFAULT '{}';
ALTER TABLE design_briefs ADD COLUMN IF NOT EXISTS scope varchar(16) NOT NULL DEFAULT 'free';
