'use client'

/**
 * bizprint.mn нүүр хуудас — цэнхэр загвар (umbverto-bizprint.odoo.com-той ижил бүтэц):
 * hero + коллаж → цэнхэр зурвас (үйлчилгээ) → 4 алхам → 12 ангилал → давуу тал → түгээмэл асуулт → CTA footer.
 * Текст, үнэ, ангилал нь албан үнийн жагсаалтаас (lib/pricing/popular.ts — админы каталогоос).
 */
import { useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, BadgeCheck, ChevronDown, PackageCheck, Truck, Wallet } from 'lucide-react'
import { popular } from '@/lib/pricing/popular'
import { catSlug } from '@/lib/pricing'
import SiteNav from './SiteNav'
import { BLUE, BlueButton, BlueFooter, Doodles, INK, OutlineButton } from './blue'
import { brand } from './content'
import { HOME_FAQ as FAQ } from './home-faq'

/** Ангилал бүрийн нүүр зураг — тухайн ангиллын эхний бүтээгдэхүүний mockup */
const catImage = (cat: string) => popular.types.find((t) => t.cat === cat)?.img ?? '/catalog-img/bizcard-1.jpg'
const catHref = (cat: string) => (catSlug(cat) ? `/shop/category/${catSlug(cat)}` : '/shop')

/**
 * Коллаж: дэлгэцийн бүтэн өргөнөөр (Odoo шиг) — хоёр захын зураг дэлгэцээс гарч тасарна.
 * Хэмжээ нь vw-ээр тул ямар ч өргөн дэлгэцэнд ижил харьцаатай.
 */
const COLLAGE: Array<{ col: string; tiles: Array<{ src: string; alt: string; h: string }> }> = [
  { col: 'flex w-[46vw] sm:w-[25vw]', tiles: [{ src: '/catalog-img/flagoutdoor-2.jpg', alt: 'Гадна туг', h: 'h-[40vw] sm:h-[22vw]' }] },
  { col: 'hidden sm:flex sm:w-[27vw]', tiles: [{ src: '/catalog-img/bizcard-2.jpg', alt: 'Нэрийн хуудас', h: 'sm:h-[12.5vw]' }, { src: '/catalog-img/poster-1.jpg', alt: 'Постер', h: 'sm:h-[13vw]' }] },
  { col: 'flex w-[52vw] sm:w-[22vw]', tiles: [{ src: '/catalog-img/banner-1.jpg', alt: 'Баннер', h: 'h-[48vw] sm:h-[24vw]' }] },
  { col: 'hidden sm:flex sm:w-[22vw]', tiles: [{ src: '/catalog-img/brochure-2.jpg', alt: 'Брошур', h: 'sm:h-[28vw]' }] },
  { col: 'flex w-[46vw] sm:w-[25vw]', tiles: [{ src: '/catalog-img/paperbag-1.jpg', alt: 'Цаасан уут', h: 'h-[40vw] sm:h-[22vw]' }] },
]

const STEPS = [
  { t: 'Бүтээгдэхүүнээ сонго', d: 'Дэлгүүрээс бараагаа сонгоод сонголт, тоо хэмжээгээ оруулна.' },
  { t: 'Хүргэлтээ сонго', d: 'Хүргэлт эсвэл Логос Төвөөс очиж авахаа сонгож, мэдээллээ бөглөнө.' },
  { t: 'Төлбөрөө төл', d: 'Дансаар шилжүүлэх эсвэл хүлээн авахдаа бэлэн, QPay, картаар төлнө.' },
  { t: 'Файлаа илгээ', d: `Хэвлэх файл, логогоо ${brand.email} хаягаар илгээнэ — бид хэвлэж хүргэнэ.` },
]

const FEATURES = [
  { Icon: PackageCheck, t: 'Чанарын баталгаа', d: 'Чанарын алдаатай бол 48 цагийн дотор буцаалт хүсэлт гаргана.' },
  { Icon: Truck, t: 'Хурдан гүйцэтгэл', d: 'Хэвлэгдэж дууссанаас хойш 1–2 хоногт хүргэнэ. Яаралтай хэвлэлийг богино хугацаанд гүйцэтгэнэ.' },
  { Icon: Wallet, t: 'Уян хатан төлбөр', d: 'Дансаар шилжүүлэх, эсвэл хүлээн авахдаа бэлэн, QPay, картаар төлнө.' },
  { Icon: BadgeCheck, t: 'Нарийвчлалтай хэвлэл', d: 'Хэвлэл бүрийн өнгө, өнгөлгөө, чанарыг шалгаж хүлээлгэн өгнө.' },
]

/* ---------- Hero + коллаж ---------- */

function Hero() {
  return (
    <section className="relative overflow-hidden bg-white">
      <Doodles />
      <div className="relative mx-auto max-w-[1040px] px-5 pb-10 pt-10 text-center sm:pt-14">
        <Link href="/shop" className="inline-flex items-center gap-2 rounded-full border border-gray-200 bg-white px-3 py-1 text-[13.5px] text-gray-600 shadow-sm hover:border-gray-300">
          <span className="rounded-full px-2 py-0.5 text-[12px] font-semibold text-white" style={{ background: BLUE }}>Шинэ</span>
          Дэлгүүр үзэх <ArrowRight size={12} />
        </Link>
        <h1 className="mt-5 text-[clamp(2rem,5.2vw,3.4rem)] font-semibold leading-[1.1] tracking-[-0.03em]" style={{ color: INK }}>
          Таны брэндийг хэвлэлээр амилуулна
        </h1>
        <p className="mx-auto mt-4 max-w-[640px] text-[17px] leading-[1.65] text-gray-600 sm:text-[18px]">
          Нэрийн хуудаснаас фасадны туг хүртэл — дизайн гаргахаас эхлээд хэвлэж, хүлээлгэн өгөх хүртэл таны захиалгыг бид бүрэн хариуцна.
        </p>
        <p className="mt-2 text-[13.5px] text-gray-500">Бүх үнэ НӨАТ орсон · {popular.version}</p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <BlueButton href="/shop">Бүтээгдэхүүн сонгох</BlueButton>
          <OutlineButton href="/quote">Үнийн санал авах</OutlineButton>
        </div>
        <p className="mt-4 text-[14px] text-gray-600">
          Загвар байхгүй юу? <Link href="/dashboard/customer/catalogs?new=prepress" className="font-medium hover:underline" style={{ color: BLUE }}>Эх бэлтгэлээ 5–30 минутад онлайнаар батлуул →</Link>
        </p>
      </div>

      {/* Коллаж: доод хагас нь цэнхэр зурвас руу орно */}
      <div className="relative w-full overflow-hidden">
        <div className="absolute inset-x-0 bottom-0 h-[42%]" style={{ background: BLUE }} />
        <div className="relative left-1/2 flex w-max -translate-x-1/2 items-end gap-[2vw] sm:gap-[1vw]">
          {COLLAGE.map((c) => (
            <div key={c.tiles[0].src} className={`shrink-0 flex-col gap-[1vw] ${c.col}`}>
              {c.tiles.map((t) => <Tile key={t.src} src={t.src} alt={t.alt} h={t.h} />)}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function Tile({ src, alt, h }: { src: string; alt: string; h: string }) {
  return (
    <div className={`relative w-full overflow-hidden rounded-[clamp(14px,1.6vw,32px)] border-[3px] border-white bg-gray-100 shadow-[0_10px_30px_rgba(17,24,39,0.15)] ${h}`}>
      <Image src={src} alt={alt} fill sizes="(min-width: 640px) 27vw, 52vw" className="object-cover" priority />
    </div>
  )
}

/* ---------- Цэнхэр зурвас: хэвлэлийн бүх үйлчилгээ ---------- */

function ServicesBand() {
  return (
    <section className="px-5 pb-16 pt-12 sm:pb-20 sm:pt-16" style={{ background: BLUE }}>
      <div className="mx-auto grid max-w-[1040px] items-center md:grid-cols-[1.15fr_1fr]">
        <div className="relative aspect-[4/3] overflow-hidden rounded-[24px] border-2 border-white/80 shadow-xl md:aspect-auto md:h-[340px]">
          <Image src="/print-landing/about-large.jpg" alt="BizPrint-ийн хэвлэлийн ажил" fill sizes="(min-width: 768px) 480px, 100vw" className="object-cover" />
        </div>
        <div className="relative -mt-10 rounded-[24px] p-6 text-white shadow-2xl sm:p-8 md:-ml-12 md:mt-0" style={{ background: INK }}>
          <h2 className="text-[26px] font-semibold leading-tight sm:text-[30px]">Хэвлэлийн бүх үйлчилгээ</h2>
          <p className="mt-3 text-[16px] leading-[1.65] text-gray-200">
            Нэрийн хуудас, туг далбаа, баннер, стикер, офсет хэвлэл — бизнесийн хэвлэлийг нэг дороос. Загваргүй бол дизайныг бид гаргана.
          </p>
          <p className="mt-3 text-[16px] leading-[1.65] text-gray-200">Дизайнаас хүлээлгэн өгөх хүртэл — таны брэндийг бүрэн хувцаслана.</p>
          <Link href="/shop" className="mt-5 inline-flex rounded-full border border-[#C9A36B] px-5 py-2 text-[15px] text-[#E8CFA4] transition-colors hover:bg-white/5">
            Захиалах
          </Link>
        </div>
      </div>
    </section>
  )
}

/* ---------- 4 алхам ---------- */

function Steps() {
  return (
    <section className="-mt-8 rounded-t-[32px] bg-white px-5 pb-14 pt-14 sm:pt-16">
      <h2 className="text-center text-[clamp(1.6rem,3.4vw,2.3rem)] font-semibold tracking-[-0.02em]" style={{ color: INK }}>
        <span style={{ color: INK }}>4</span> алхамаар захиална
      </h2>
      <ol className="mx-auto mt-10 grid max-w-[1200px] gap-8 sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map((s, i) => (
          <li key={s.t} className="text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full text-[19px] font-semibold" style={{ background: INK, color: '#5B8DEF' }}>{i + 1}</span>
            <h3 className="mt-4 text-[18px] font-semibold text-gray-900">{s.t}</h3>
            <p className="mx-auto mt-2 max-w-[230px] text-[15px] leading-[1.6] text-gray-600">{s.d}</p>
          </li>
        ))}
      </ol>
    </section>
  )
}

/* ---------- 12 ангилал ---------- */

function Categories() {
  return (
    <section className="bg-white px-5 pb-16 pt-6">
      <div className="mx-auto max-w-[1200px]">
        <h2 className="text-[clamp(1.5rem,3vw,2rem)] font-semibold tracking-[-0.02em]" style={{ color: INK }}>Дэлгүүр үзэх</h2>
        <p className="mt-1 text-[16px] text-gray-600">{popular.categories.length} ангиллын {popular.types.length} гаруй бүтээгдэхүүнээс өөрт хэрэгтэйгээ сонгоорой.</p>
        <div className="mt-4">
          <OutlineButton href="/shop" size="sm">Бүгдийг харах <ArrowRight size={13} /></OutlineButton>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3">
          {popular.categories.map((c) => (
            <Link key={c} href={catHref(c)} className="group relative block aspect-square overflow-hidden rounded-[20px] bg-gray-100">
              <Image src={catImage(c)} alt={c} fill sizes="(min-width: 768px) 320px, 50vw" className="object-cover transition-transform duration-500 group-hover:scale-[1.04]" />
              <span className="absolute inset-0 bg-black/25 transition-colors duration-300 group-hover:bg-black/45" />
              <span className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-3 text-center">
                <span className="text-[17px] font-semibold text-white drop-shadow sm:text-[20px]">{c}</span>
                <span className="translate-y-1 rounded-full bg-white px-3 py-1 text-[13.5px] font-medium text-gray-900 opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">Одоо үзэх</span>
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  )
}

/* ---------- Хаягаа 3D-ээр ---------- */

function Sign3D() {
  return (
    <section className="bg-white px-5 pb-16">
      <div className="relative mx-auto grid max-w-[1200px] items-center gap-8 overflow-hidden rounded-[28px] p-6 sm:p-10 md:grid-cols-[1fr_1.35fr]"
        style={{ background: 'linear-gradient(120deg, #FFF3EA 0%, #FCEFFF 52%, #EAF2FF 100%)' }}>
        <span aria-hidden className="pointer-events-none absolute -left-16 -top-20 h-64 w-64 rounded-full opacity-40 blur-3xl" style={{ background: BLUE }} />
        <span aria-hidden className="pointer-events-none absolute -bottom-24 right-10 h-72 w-72 rounded-full bg-[#8B5CF6] opacity-25 blur-3xl" />
        <div className="relative">
          <span className="inline-block rounded-full px-3 py-1 text-[12.5px] font-semibold text-white" style={{ background: BLUE }}>Шинэ · 3D</span>
          <h2 className="mt-3 text-[clamp(1.6rem,3.2vw,2.2rem)] font-semibold leading-tight tracking-[-0.02em]" style={{ color: INK }}>
            Хаягаа 3D-ээр <span className="bg-gradient-to-r from-[#FF3B3B] via-[#8B5CF6] to-[#00B8FF] bg-clip-text text-transparent">гэрэлтүүлээд</span> хараарай
          </h2>
          <p className="mt-3 text-[16px] leading-[1.6] text-gray-600">Байгууллагынхаа нэрийг бичээд гэрэлтэй биет үсэг шөнө, өдөр яаж харагдахыг шууд үзнэ. Фонт, өнгө, RGB гэрлээ сонгоод үнээ тэр дор нь мэдээрэй.</p>
          <ul className="mt-4 flex flex-wrap gap-2 text-[13.5px] font-medium text-gray-700">
            {['🌈 RGB анивчдаг гэрэл', '🌙 Өдөр / шөнийн харагдац', '₮ Үнэ шууд'].map((x) => (
              <li key={x} className="rounded-full border border-white bg-white/70 px-3 py-1 shadow-sm">{x}</li>
            ))}
          </ul>
          <div className="mt-6">
            <BlueButton href="/product/letters#order">Хаягаа үүсгэх <ArrowRight size={14} /></BlueButton>
          </div>
        </div>
        <Link href="/product/letters#order" aria-label="Хаягаа 3D-ээр үүсгэх"
          className="relative block aspect-[108/51] overflow-hidden rounded-2xl shadow-[0_24px_60px_-18px_rgba(76,29,149,0.55)] ring-1 ring-white/60 transition-transform duration-500 hover:-translate-y-1">
          <Image src="/sign3d-rgb.webp" alt="RGB гэрэл анивчдаг биет үсгийн хаягийн 3D жишээ" fill unoptimized sizes="(min-width: 768px) 640px, 100vw" className="object-cover" />
        </Link>
      </div>
    </section>
  )
}

/* ---------- Каталог үүсгэгч ---------- */

function CatalogMakerBand() {
  return (
    <section className="bg-white px-5 pb-16">
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-6 rounded-[28px] bg-[#EEF0F4] p-6 sm:p-8">
        <div className="min-w-[240px] flex-1">
          <span className="inline-block rounded-full px-3 py-1 text-[12.5px] font-semibold text-white" style={{ background: BLUE }}>Шинэ · Үнэгүй</span>
          <h2 className="mt-3 text-[clamp(1.5rem,3vw,2rem)] font-semibold tracking-[-0.02em]" style={{ color: INK }}>Каталог, ном, сэтгүүлээ өөрөө бүтээ</h2>
          <p className="mt-2 text-[16px] leading-[1.6] text-gray-600">Бүтээгдэхүүний каталог 5 минутад, ойн ном, ураг удмын ном, сэтгүүлийг олон хүнээс материал цуглуулж — систем хуудаслаж, хэвлэлд бэлэн PDF гаргана. Хүсвэл бид хэвлэж хүргэнэ.</p>
        </div>
        <BlueButton href="/catalog-maker">Эхлэх <ArrowRight size={14} /></BlueButton>
      </div>
    </section>
  )
}

/* ---------- Онлайн эх бэлтгэл: 5 түвшин (GIF) ---------- */

const PREPRESS_LEVELS = [
  { n: 1, min: 5, t: 'Текст, мэдээлэл солих' },
  { n: 2, min: 10, t: 'Бэлэн загвараар' },
  { n: 3, min: 15, t: 'Шинэ эх бэлтгэл' },
  { n: 4, min: 20, t: 'Брэндэд тохируулах' },
  { n: 5, min: 30, t: 'Том хэмжээний хэвлэл' },
]

function OnlinePrepress() {
  return (
    <section className="bg-white px-5 pb-16 pt-4">
      <div className="mx-auto max-w-[1200px] overflow-hidden rounded-[28px] p-6 sm:p-10" style={{ background: '#6C2BD9' }}>
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div className="max-w-[640px]">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-[12.5px] font-semibold text-white">
              <span className="h-2 w-2 rounded-full bg-[#FF8A4C]" /> Онлайн эх бэлтгэл
            </span>
            <h2 className="mt-3 text-[clamp(1.7rem,3.6vw,2.6rem)] font-bold leading-[1.1] tracking-[-0.02em] text-white">
              Эх бэлтгэлээ <span style={{ color: '#FF8A4C' }}>5–30 минутад</span> батлуул
            </h2>
            <p className="mt-3 text-[16px] leading-[1.6] text-white/85">
              Бид ихэвчлэн онлайнаар ажилладаг — файл, санаагаа илгээгээд л загвараа батлуулна. Очиж хүлээх шаардлагагүй, таны цаг, мөнгийг бүрэн хэмнэнэ.
            </p>
          </div>
          <Link href="/dashboard/customer/catalogs?new=prepress" className="inline-flex items-center gap-2 rounded-full bg-[#D9531F] px-6 py-3 text-[15px] font-semibold text-white hover:bg-[#B8431A]">
            Эх бэлтгэл хийлгээд туршаад үз <ArrowRight size={15} />
          </Link>
        </div>
        <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {PREPRESS_LEVELS.map((l) => (
            <Link key={l.n} href="/dashboard/customer/catalogs?new=prepress" className="group block overflow-hidden rounded-2xl bg-white/10 transition-transform hover:-translate-y-1">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/prepress/level-${l.n}.gif`} alt={`Түвшин ${l.n}: ${l.t} — ${l.min} минутад`} width={600} height={600} loading="lazy" className="block aspect-square w-full" />
              <span className="block px-3 py-2 text-[13px] font-semibold text-white">Түвшин {l.n} · {l.min} мин</span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  )
}

/* ---------- Давуу тал ---------- */

function Features() {
  return (
    <section className="px-3 pb-10">
      <div className="rounded-[28px] bg-[#EEF0F4] px-5 py-10">
        <ul className="mx-auto grid max-w-[1200px] gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map(({ Icon, t, d }) => (
            <li key={t} className="flex gap-3">
              <Icon size={34} strokeWidth={1.3} className="shrink-0 text-gray-700" />
              <span>
                <span className="block text-[16px] font-semibold text-gray-900">{t}</span>
                <span className="mt-1 block text-[14px] leading-[1.55] text-gray-600">{d}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

/* ---------- Түгээмэл асуулт ---------- */

function Faq() {
  const [open, setOpen] = useState(0)
  return (
    <section className="relative overflow-hidden bg-white px-5 pb-16 pt-8">
      <Doodles />
      <div className="relative mx-auto grid max-w-[1200px] gap-8 md:grid-cols-[1fr_1.2fr]">
        <div>
          <h2 className="text-[clamp(1.5rem,3vw,2rem)] font-semibold tracking-[-0.02em]" style={{ color: INK }}>Түгээмэл асуулт</h2>
          <p className="mt-1 text-[16px] text-gray-600">Захиалгын талаар хамгийн их асуудаг асуултууд.</p>
          <Link href="/faq" className="mt-3 inline-flex items-center gap-1 text-[15px] font-medium hover:underline" style={{ color: BLUE }}>Бүх асуулт <ArrowRight size={13} /></Link>
        </div>
        <ul className="divide-y divide-gray-200 border-y border-gray-200">
          {FAQ.map((f, i) => (
            <li key={f.q}>
              <button type="button" onClick={() => setOpen(open === i ? -1 : i)} aria-expanded={open === i} className="flex w-full items-center justify-between gap-4 py-4 text-left text-[17px] font-semibold text-gray-900">
                {f.q}
                <ChevronDown size={16} className={`shrink-0 transition-transform duration-300 ${open === i ? 'rotate-180' : ''}`} />
              </button>
              {open === i && <p className="pb-4 text-[16px] leading-[1.65] text-gray-600">{f.a}</p>}
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

export default function HomeBlue() {
  return (
    <div className="bg-white font-sans text-gray-900" data-theme="light">
      <div className="sticky top-0 z-[900]">
        <SiteNav />
      </div>
      <main>
        <Hero />
        <ServicesBand />
        <Steps />
        <OnlinePrepress />
        <Categories />
        <Sign3D />
        <CatalogMakerBand />
        <Features />
        <Faq />
      </main>
      <BlueFooter />
    </div>
  )
}
