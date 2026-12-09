-- Урилгын зочин: цаасан урилга гардуулах уу, цахимаар илгээх үү (хоёулаа)
ALTER TABLE invitation_guests ADD COLUMN IF NOT EXISTS delivery varchar(12) NOT NULL DEFAULT 'digital';
