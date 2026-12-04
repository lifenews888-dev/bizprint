-- SMS мэдэгдлийн бүртгэл. SMS_MODE=off үед «off» төлөвтэй хадгалагдаж, ямар мессеж явах байсныг админ харна.
CREATE TABLE IF NOT EXISTS sms_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  to_phone varchar(20) NOT NULL,
  body text NOT NULL,
  purpose varchar(40) NOT NULL,
  ref_id varchar(80),
  status varchar(12) NOT NULL DEFAULT 'queued',   -- queued | sent | failed | off
  error text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sms_logs_created_idx ON sms_logs (created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS sms_logs_dedupe_idx ON sms_logs (purpose, ref_id, to_phone) WHERE ref_id IS NOT NULL;
