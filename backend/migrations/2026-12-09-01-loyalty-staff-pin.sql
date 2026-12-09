-- Урамшууллын карт: тамга дарах, шагнал олгохыг кассын ажилтан ПИН-ээр батална.
-- Өмнө нь хэрэглэгч картын QR-ийг уншуулаад өөрөө өдөр бүр тамга авч, шагналаа өөрөө «ашигласан» болгож чаддаг байсан.
ALTER TABLE loyalty_programs ADD COLUMN IF NOT EXISTS staff_pin varchar(8);
UPDATE loyalty_programs
   SET staff_pin = lpad((floor(random() * 10000))::int::text, 4, '0')
 WHERE staff_pin IS NULL;
