-- Нэрийн хуудасны загварын ангилал (Vistaprint маягаар): салбар, хэв маяг, өнгө
ALTER TABLE bizcard_designs ADD COLUMN IF NOT EXISTS industry varchar(40);
ALTER TABLE bizcard_designs ADD COLUMN IF NOT EXISTS style varchar(40);
ALTER TABLE bizcard_designs ADD COLUMN IF NOT EXISTS colors text[] NOT NULL DEFAULT '{}';
CREATE INDEX IF NOT EXISTS bizcard_designs_industry_idx ON bizcard_designs (industry);
