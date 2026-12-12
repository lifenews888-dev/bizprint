-- Эх бэлтгэлийн бриф → дизайнерын ажил (design_requests) холбоос
ALTER TABLE design_briefs ADD COLUMN IF NOT EXISTS design_request_id uuid NULL;
