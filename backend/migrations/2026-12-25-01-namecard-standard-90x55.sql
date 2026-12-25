-- Нэрийн хуудасны стандарт хэмжээ 90×55 мм (өмнөх seed: 90×54, 90×50).
-- Зөвхөн seed-ээс ирсэн яг тэр утгыг солино; админы гараар оруулсан хэмжээнд хүрэхгүй.
-- Захиалгын түүх, үнэд өөрчлөлт орохгүй. Дахин ажиллуулахад аюулгүй.
DO $$
BEGIN
  IF to_regclass('public.quote_configs') IS NOT NULL THEN
    UPDATE quote_configs q
       SET sizes = (
         SELECT jsonb_agg(
                  CASE WHEN s.v->>'w' = '90' AND s.v->>'h' = '54'
                       THEN s.v || jsonb_build_object('label', '90×55мм (стандарт)', 'h', 55)
                       ELSE s.v END ORDER BY s.i)
           FROM jsonb_array_elements(q.sizes) WITH ORDINALITY AS s(v, i))
     WHERE q.product_type = 'business-card'
       AND jsonb_typeof(q.sizes) = 'array'
       AND q.sizes @> '[{"w": 90, "h": 54}]'::jsonb
       AND NOT q.sizes @> '[{"w": 90, "h": 55}]'::jsonb;
  END IF;

  IF to_regclass('public.product_size_options') IS NOT NULL THEN
    UPDATE product_size_options
       SET size_label = 'Визит карт (90×55мм)', height_mm = 55
     WHERE size_code = 'BUSINESS_CARD'
       AND size_label = 'Визит карт (90×50мм)'
       AND width_mm = 90 AND height_mm = 50;
  END IF;
END $$;
