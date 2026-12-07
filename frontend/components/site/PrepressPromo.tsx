import Link from 'next/link'

/**
 * Офсет хэвлэлийн бараа бүрийн доор гарах «чадварлаг эх бэлтгэгч» сурталчилгаа (постер маягтай).
 * Зөвхөн бодит давуу талыг бичнэ. «Үнэгүй» гэж амлахгүй: том эх бэлтгэлийн үнэ тохиролцоогоор.
 */
const BOOKISH = new Set(['book', 'magazine', 'catalog-print', 'booklet'])

const POINTS = [
  { n: '01', t: 'Ном, каталогийн бүтэцтэй ажилладаг', d: 'Бүлэг, агуулга, хуудасны дугаар, зураг хүснэгтийг хэвлэлийн стандартаар хуудаслана.' },
  { n: '02', t: 'Хэвлэлд бэлэн PDF', d: '3 мм bleed, фонт суулгасан, хуудас 4-ийн үржвэрээр. Хэвлэх үйлдвэр буцаахгүй файл.' },
  { n: '03', t: 'Монгол бичиг үсэг зөв', d: 'Ө, Ү, ₮ тэмдэгт эвдрэхгүй фонтоор. Хэвлэхээс өмнө нотолгоог танд үзүүлж батлуулна.' },
  { n: '04', t: 'Нэг дор: эх бэлтгэл + хэвлэл', d: 'Эх бэлтгэлийн дараа офсет, дижитал үнийн саналыг шууд гаргаж, хэвлэлийг нэг газраас хариуцна.' },
  { n: '05', t: 'Вэб каталог + QR', d: 'Хэвлэлтэй зэрэгцээд онлайн каталог, QR холбоос гаргаж болно.' },
  { n: '06', t: 'Олон хүний материалыг нэгтгэнэ', d: 'Ойн ном, ургийн бичиг: оролцогч бүрт холбоос өгч бичвэр, зургаа өөрсдөөр нь оруулуулна.' },
] as const

export default function PrepressPromo({ slug }: { slug: string }) {
  const kind = BOOKISH.has(slug) ? 'catalog' : 'flyer'
  return (
    <section className="border-t border-gray-200 bg-white" aria-labelledby="prepress-promo-title">
      <div className="mx-auto max-w-[1240px] px-4 py-10 sm:px-6">
        <div className="relative overflow-hidden rounded-3xl bg-[#14161B] text-white shadow-[0_20px_50px_rgba(17,24,39,0.18)]">
          <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-[340px] w-[340px] rounded-full bg-[#D9531F] opacity-90" />
          <div aria-hidden className="pointer-events-none absolute -right-6 top-20 h-[180px] w-[180px] rounded-full border-[18px] border-white/10" />
          <div className="relative grid gap-8 p-6 sm:p-10 lg:grid-cols-[1.05fr_1fr]">
            <div>
              <span className="inline-block rounded-full bg-[#D9531F] px-3 py-1 text-[12.5px] font-semibold uppercase tracking-wide">Эх бэлтгэлийн үйлчилгээ</span>
              <h2 id="prepress-promo-title" className="mt-4 text-[32px] font-bold leading-[1.12] sm:text-[42px]">
                Ном, каталогийн<br />чадварлаг эх бэлтгэгч
              </h2>
              <p className="mt-4 max-w-[480px] text-[16.5px] leading-[1.6] text-white/80">
                Бичвэр, зураг, санаагаа өгөөрэй — дизайнер хуудаслаж, хэвлэлд бэлэн файл болгоод, офсет хэвлэлд шууд оруулна.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link href={`/dashboard/customer/catalogs?new=prepress&kind=${kind}`}
                  className="rounded-full bg-[#D9531F] px-5 py-3 text-[15.5px] font-semibold text-white transition-colors hover:bg-[#c2461a]">
                  Дизайнерт эх бэлтгүүлэх →
                </Link>
                <Link href="/catalog-maker"
                  className="rounded-full border border-white/30 px-5 py-3 text-[15.5px] font-medium text-white transition-colors hover:bg-white/10">
                  Хэвлэл бүтээгчээр өөрөө хийх
                </Link>
              </div>
              <p className="mt-5 text-[13.5px] text-white/60">Үнийг ажлын хэмжээгээр тохиролцоно · Утас 7200-0444</p>
            </div>
            <ol className="grid gap-3 sm:grid-cols-2">
              {POINTS.map((p) => (
                <li key={p.n} className="rounded-2xl bg-white/[0.06] p-4 ring-1 ring-white/10">
                  <span className="text-[13px] font-bold text-[#F08A5D]">{p.n}</span>
                  <b className="mt-1 block text-[15.5px] leading-snug">{p.t}</b>
                  <span className="mt-1 block text-[13.5px] leading-[1.5] text-white/70">{p.d}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </section>
  )
}
