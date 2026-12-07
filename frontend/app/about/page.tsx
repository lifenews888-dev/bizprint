import type { Metadata } from 'next'
import Link from 'next/link'
import { brand } from '@/components/site/content'
import { catalog, typesOf, catSlug } from '@/lib/pricing'
import { products } from '@/lib/pricing/taxonomy'
import { loadSiteData } from '@/lib/pricing/overrides'

export const revalidate = 300

export const metadata: Metadata = {
  title: 'Бидний тухай — BizPrint · Юү Эм Би Верто ХХК',
  description:
    'BizPrint — нэрийн хуудас, брошур, туг далбаа, баннер, стикер, гэрэлт хаяг, товгор үсэг, бэлэг дурсгалын хэвлэлийг албан үнээр онлайнаар захиалах платформ. Юү Эм Би Верто ХХК.',
  alternates: { canonical: 'https://bizprint.mn/about' },
}

/** Үйл ажиллагааны чиглэл — ангилал бүрийн товч тайлбар (ангиллын нэр, дэд ангиллыг каталогоос шууд авна) */
const CAT_DESC: Record<string, string> = {
  'business-card': 'Энгийн, бүрэлттэй, лактай хоёр талт нэрийн хуудас.',
  marketing: 'Брошур, танилцуулга, кирматай хавтас, постер, меню, ном, каталог.',
  office: 'Албан бланк, ширээний календарь зэрэг байгууллагын хэвлэл.',
  banner: 'Хулдаасан баннер, стенд баннер, арга хэмжээний фон самбар.',
  sticker: 'Авто, тунгалаг, UV, фосфортой, соронзтой стикер, цонхны хуулга.',
  board: 'PVC, хөөсөн, акрил, метал хавтан хэвлэл, хаалганы хаяг, заагч.',
  flag: 'Ширээний тугнаас эхлээд 4–60 м шонтой гадна туг хүртэл, суурь, шонтой нь.',
  signage: 'Гэрэлт хайрцаг, товгор үсэг, нерж, фасадны хаяг — суурилуулалттай.',
  apparel: 'Футболк, малгай, хувцасны DTF хэвлэл.',
  promo: 'Лого хэвлэлтэй үзэг, дэвтэр, аяга, термос, флаш диск, бэлгийн сет.',
  badge: 'Үнэмлэх, оосор, мандат, энгэрийн тэмдэг, медаль, шагналын тууз.',
  photo: 'Фото зураг хэвлэл, фото альбум, даавуун (канвас) зураг.',
}

const WHY = [
  { t: 'Ил тод албан үнэ', d: 'Бүх бүтээгдэхүүний үнэ НӨАТ орсон байдлаар сайтад нээлттэй. Олноор авахад нэгжийн үнэ шатлалаар буурна.' },
  { t: 'Мэргэшсэн үйлдвэрүүдтэй хамтарна', d: 'Офсет хэвлэл, өргөн форматын хэвлэл, туг далбаа, хаяг рекламыг тус бүрийн чиглэлээр мэргэшсэн үйлдвэрт хийлгэж, чанарыг нь хянана.' },
  { t: 'Эх бэлтгэл', d: 'Бэлэн файлгүй бол лого, бичвэрээ илгээхэд эх бэлтгэлийг гаргаж, таны баталгаажуулалтаар хэвлэлд оруулна.' },
  { t: 'Нэг дороос', d: 'Нэрийн хуудаснаас эхлээд барилгын фасадны хаяг хүртэл нэг захиалгаар, нэг нэхэмжлэхээр.' },
]

const STEPS = [
  { t: 'Бүтээгдэхүүнээ сонгоно', d: 'Ангиллаас хэрэгтэй бараагаа олж, хэмжээ, материал, тоо ширхгээ сонгоно.' },
  { t: 'Файл эсвэл логоо оруулна', d: 'Хэвлэлийн файлаа хавсаргана. Файлгүй бол лого, бичвэрээ оруулж, имэйлээ үлдээнэ.' },
  { t: 'Төлбөрөө төлнө', d: 'Онлайн төлбөр, дансаар шилжүүлэх, нэхэмжлэх, бэлэн мөнгө — аль нь тохирохоор.' },
  { t: 'Хэвлэгдэнэ', d: 'Эх бэлтгэлийг баталгаажуулсны дараа хэвлэл, угсралтад орно.' },
  { t: 'Хүргэлт эсвэл очиж авах', d: 'Улаанбаатарт бүсээс хамаарч 10,000–25,000₮-өөр хүргэнэ. Логос Төвөөс өөрөө ирж авч болно.' },
]

const FACTS = [
  { k: 'Хуулийн этгээд', v: `${brand.company} (UMB Verto LLC)` },
  { k: 'Хаяг', v: brand.address },
  { k: 'Утас', v: brand.phone, href: brand.phoneHref },
  { k: 'Имэйл', v: brand.email, href: `mailto:${brand.email}` },
  { k: 'Ажлын цаг', v: 'Даваа – Баасан, 09:00 – 18:00 · онлайн захиалга 24/7' },
]

const POLICY = [
  { t: 'Төлбөр', d: 'Онлайн төлбөр, дансаар шилжүүлэх, байгууллагад нэхэмжлэх, бэлэн мөнгө.' },
  { t: 'Хүргэлт', d: 'Улаанбаатар хотод бүсээс хамаарч 10,000–25,000₮. Аймаг, орон нутагт унаа, каргоны цэг хүртэл.' },
  { t: 'Файлын хадгалалт', d: 'Хэвлэлийн файлыг системд 60 хоног хадгална. Өөрийн хуулбарыг татаж авч хадгалаарай.' },
]

export default async function AboutPage() {
  await loadSiteData()
  const cats = catalog.categories.map((c) => ({ name: c, slug: catSlug(c), subs: typesOf(c) }))
  const productCount = products.length
  const subCount = cats.reduce((n, c) => n + c.subs.length, 0)

  return (
    <div className="bg-white">
      {/* HERO */}
      <section className="relative overflow-hidden bg-[#0F0B1E] text-white">
        <div className="pointer-events-none absolute -left-24 -top-32 h-[420px] w-[420px] rounded-full bg-[#D9531F]/35 blur-[110px]" />
        <div className="pointer-events-none absolute -right-20 top-10 h-[460px] w-[460px] rounded-full bg-[#8B5CF6]/40 blur-[120px]" />
        <div className="relative mx-auto max-w-[1440px] px-5 pb-14 pt-12 sm:px-8 sm:pt-16 lg:px-12 lg:pb-20">
          <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-[12px] font-medium uppercase tracking-[0.12em] text-white/80">
            Бидний тухай
          </p>
          <h1 className="max-w-3xl text-[32px] font-bold leading-[1.15] !text-white sm:text-[44px] lg:text-[52px]">Хэвлэл, хаяг реклам, бэлэг дурсгал — нэг дороос.</h1>
          <p className="mt-5 max-w-2xl text-[15px] leading-[1.65] text-white/70 sm:text-[17px]">
            BizPrint бол {brand.company}-ийн хэвлэлийн захиалгын платформ. Нэрийн хуудаснаас эхлээд туг далбаа, баннер, гэрэлт хаяг,
            бэлэг дурсгал хүртэлх бүтээгдэхүүнийг албан үнээр нь харж, онлайнаар захиална.
          </p>
          <dl className="mt-10 grid max-w-2xl grid-cols-3 gap-4">
            {[
              { n: cats.length, l: 'ангилал' },
              { n: subCount, l: 'дэд ангилал' },
              { n: productCount, l: 'бүтээгдэхүүн' },
            ].map((s) => (
              <div key={s.l} className="rounded-2xl border border-white/10 bg-white/5 p-4">
                <dt className="text-[13px] text-white/60">{s.l}</dt>
                <dd className="mt-1 text-[28px] font-bold leading-none text-white">{s.n}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
        {/* ЗОРИЛГО */}
        <section className="grid gap-5 py-14 md:grid-cols-2">
          <div className="rounded-2xl border border-gray-200 p-6">
            <h2 className="text-[20px] font-bold text-gray-900">Эрхэм зорилго</h2>
            <p className="mt-3 text-[15px] leading-[1.7] text-gray-600">
              Хэвлэлийн захиалгыг хэн бүхэнд ойлгомжтой, хурдан, ил тод болгох — үнийг нь урьдчилан мэдэж, файлаа илгээж, захиалгынхаа явцыг хянах.
            </p>
          </div>
          <div className="rounded-2xl border border-gray-200 p-6">
            <h2 className="text-[20px] font-bold text-gray-900">Бидний ажлын зарчим</h2>
            <p className="mt-3 text-[15px] leading-[1.7] text-gray-600">
              Захиалга бүрийг тухайн чиглэлээр мэргэшсэн үйлдвэрт хийлгэж, эх бэлтгэлээс хүргэлт хүртэл нэг цэгээс хариуцна.
            </p>
          </div>
        </section>

        {/* БҮТЭЭГДЭХҮҮН, ҮЙЛЧИЛГЭЭ */}
        <section className="border-t border-gray-100 py-14">
          <h2 className="text-[26px] font-bold text-gray-900">Бүтээгдэхүүн, үйлчилгээ</h2>
          <p className="mt-2 max-w-2xl text-[15px] text-gray-600">Ангилал бүр дээр дарж үнэ, сонголтыг нь харна уу.</p>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {cats.map((c) => (
              <div key={c.slug} className="rounded-2xl border border-gray-200 p-5 transition hover:border-[#D9531F]/50 hover:shadow-sm">
                <Link href={`/shop/category/${c.slug}`} className="text-[17px] font-semibold text-gray-900 hover:text-[#D9531F]">
                  {c.name}
                </Link>
                {CAT_DESC[c.slug] && <p className="mt-1.5 text-[14px] leading-[1.6] text-gray-600">{CAT_DESC[c.slug]}</p>}
                <ul className="mt-3 flex flex-wrap gap-1.5">
                  {c.subs.map((s) => (
                    <li key={s.slug}>
                      <Link href={`/shop/category/${c.slug}#${s.slug}`} className="inline-block rounded-full bg-gray-100 px-2.5 py-1 text-[12.5px] text-gray-700 hover:bg-[#D9531F]/10 hover:text-[#D9531F]">
                        {s.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        {/* ЯАГААД */}
        <section className="border-t border-gray-100 py-14">
          <h2 className="text-[26px] font-bold text-gray-900">Яагаад BizPrint гэж?</h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {WHY.map((w, i) => (
              <div key={w.t} className="rounded-2xl bg-gray-50 p-5">
                <span className="text-[13px] font-bold text-[#D9531F]">0{i + 1}</span>
                <h3 className="mt-2 text-[16px] font-semibold text-gray-900">{w.t}</h3>
                <p className="mt-1.5 text-[14px] leading-[1.6] text-gray-600">{w.d}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ЗАХИАЛГЫН ЯВЦ */}
        <section className="border-t border-gray-100 py-14">
          <h2 className="text-[26px] font-bold text-gray-900">Захиалга хэрхэн явагддаг вэ</h2>
          <ol className="mt-8 grid gap-4 md:grid-cols-5">
            {STEPS.map((s, i) => (
              <li key={s.t} className="rounded-2xl border border-gray-200 p-5">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#D9531F] text-[14px] font-bold text-white">{i + 1}</span>
                <h3 className="mt-3 text-[15px] font-semibold text-gray-900">{s.t}</h3>
                <p className="mt-1.5 text-[13.5px] leading-[1.6] text-gray-600">{s.d}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* НӨХЦӨЛ */}
        <section className="grid gap-4 border-t border-gray-100 py-14 md:grid-cols-3">
          {POLICY.map((p) => (
            <div key={p.t} className="rounded-2xl bg-gray-50 p-5">
              <h3 className="text-[16px] font-semibold text-gray-900">{p.t}</h3>
              <p className="mt-1.5 text-[14px] leading-[1.6] text-gray-600">{p.d}</p>
            </div>
          ))}
        </section>

        {/* КОМПАНИЙН МЭДЭЭЛЭЛ */}
        <section className="border-t border-gray-100 py-14">
          <h2 className="text-[26px] font-bold text-gray-900">Компанийн мэдээлэл</h2>
          <dl className="mt-6 divide-y divide-gray-100 rounded-2xl border border-gray-200">
            {FACTS.map((f) => (
              <div key={f.k} className="grid gap-1 px-5 py-4 sm:grid-cols-[200px_1fr]">
                <dt className="text-[14px] text-gray-500">{f.k}</dt>
                <dd className="text-[15px] text-gray-900">
                  {f.href ? <a href={f.href} className="hover:text-[#D9531F]">{f.v}</a> : f.v}
                </dd>
              </div>
            ))}
          </dl>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/shop" className="rounded-full bg-[#D9531F] px-6 py-3 text-[15px] font-semibold text-white hover:bg-[#c2481a]">
              Бүтээгдэхүүн үзэх
            </Link>
            <Link href="/contact" className="rounded-full border border-gray-300 px-6 py-3 text-[15px] font-semibold text-gray-800 hover:border-[#D9531F] hover:text-[#D9531F]">
              Холбоо барих
            </Link>
          </div>
        </section>
      </div>
    </div>
  )
}
