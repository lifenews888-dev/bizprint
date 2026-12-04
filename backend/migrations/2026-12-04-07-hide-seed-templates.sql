-- «Seed загварууд» товчоор нэмэгдсэн жишээ загварууд (хэвлэлтэй холбоогүй фото зурагтай) үйлчлүүлэгчид
-- харагдаж байсныг нууна. Админы «Загвар сан»-д үлдэнэ, «Идэвхжүүлэх»-ээр буцааж нээж болно.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'templates' AND column_name = 'is_active')
     AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'templates' AND column_name = 'designer_id') THEN
    UPDATE templates SET is_active = false WHERE designer_id = 'system';
  END IF;
END $$;
