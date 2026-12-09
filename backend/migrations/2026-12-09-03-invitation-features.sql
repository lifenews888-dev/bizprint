-- Цахим урилга: загварын өнгө, хөтөлбөр, бэлгийн данс, зочдын зургийн цомог, хүүхдийн тоо
ALTER TABLE invitations ADD COLUMN IF NOT EXISTS theme varchar(20) NOT NULL DEFAULT 'dark';
ALTER TABLE invitations ADD COLUMN IF NOT EXISTS program jsonb DEFAULT '[]';
ALTER TABLE invitations ADD COLUMN IF NOT EXISTS gift jsonb;
ALTER TABLE invitations ADD COLUMN IF NOT EXISTS guest_photos jsonb DEFAULT '[]';
ALTER TABLE invitations ADD COLUMN IF NOT EXISTS guest_upload boolean NOT NULL DEFAULT true;
ALTER TABLE invitation_guests ADD COLUMN IF NOT EXISTS children_count int NOT NULL DEFAULT 0;
