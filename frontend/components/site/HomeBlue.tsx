'use client'

/**
 * bizprint.mn нүүр хуудас — цэнхэр загвар (umbverto-bizprint.odoo.com-той ижил бүтэц):
 * hero + коллаж → цэнхэр зурвас (үйлчилгээ) → 4 алхам → 12 ангилал → давуу тал → түгээмэл асуулт → CTA footer.
 * Текст, үнэ, ангилал нь албан үнийн жагсаалтаас (lib/pricing/popular.json).
 */
import { useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, BadgeCheck, ChevronDown, PackageCheck, Truck, Wallet } from 'lucide-react'
import popular from '@/lib/pricing/popular.json'
import { catSlug } from '@/lib/pricing'
import SiteNav from './SiteNav'
import { BLUE, BlueButton, BlueFooter, Doodles, INK, OutlineButton } from './blue'
import { brand } from './content'
import { HOME_FAQ as FAQ } from './home-faq'

const CATS = popular.categories
const TYPE_COUNT = popular.types.length
/** Ангилал бүрийн нүүр зураг — тухайн ангиллын эхний бүтээгдэхүүний mockup */
const catImage = (cat: string) => popular.types.find((t) => t.cat === cat)?.img ?? '/catalog-img/bizcard-1.jpg'
const catHref = (cat: string) => (catSlug(cat) ? `/shop/category/${catSlug(cat)}` : '/shop')

const COLLAGE = [
  { src: '/catalog-img/flagoutdoor-2.jpg', alt: 'Гадна туг', h: 'h-[220px] sm:h-[300px]' },
  { src: '/catalog-img/bizcard-2.jpg', alt: 'Нэрийн хуудас', h: 'h-[160px] sm:h-[210px]', below: { src: '/catalog-img/poster-1.jpg', alt: 'Постер', h: 'h-[150px] sm:h-[190px]' } },
  { src: '/catalog-img/banner-1.jpg', alt: 'Баннер', h: 'h-[260px] sm:h-[380px]' },
  { src: '/catalog-img/brochure-2.jpg', alt: 'Брошур', h: 'h-[300px] sm:h-[420px]' },
  { src: '/catalog-img/paperbag-1.jpg', alt: 'Цаасан уут', h: 'h-[220px] sm:h-[300px]' },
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
      <div className="relative mx-auto max-w-[900px] px-5 pb-10 pt-10 text-center sm:pt-14">
        <Link href="/shop" className="inline-flex items-center gap-2 rounded-full border border-gray-200 bg-white px-3 py-1 text-[12px] text-gray-600 shadow-sm hover:border-gray-300">
          <span className="rounded-full px-2 py-0.5 text-[11px] font-semibold text-white" style={{ background: BLUE }}>Шинэ</span>
          Дэлгүүр үзэх <ArrowRight size={12} />
        </Link>
        <h1 className="mt-5 text-[clamp(2rem,5.2vw,3.4rem)] font-semibold leading-[1.1] tracking-[-0.03em]" style={{ color: INK }}>
          Таны брэндийг хэвлэлээр амилуулна
        </h1>
        <p className="mx-auto mt-4 max-w-[640px] text-[15px] leading-[1.65] text-gray-600 sm:text-[16px]">
          Нэрийн хуудаснаас фасадны туг хүртэл — дизайн гаргахаас эхлээд хэвлэж, хүлээлгэн өгөх хүртэл таны захиалгыг бид бүрэн хариуцна.
        </p>
        <p className="mt-2 text-[12px] text-gray-500">Бүх үнэ НӨАТ орсон · {popular.version}</p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <BlueButton href="/shop">Бүтээгдэхүүн сонгох</BlueButton>
          <OutlineButton href="/quote">Үнийн санал авах</OutlineButton>
        </div>
      </div>

      {/* Коллаж: доод хагас нь цэнхэр зурвас руу орно */}
      <div className="relative">
        <div className="absolute inset-x-0 bottom-0 h-[45%]" style={{ background: BLUE }} />
        <div className="relative mx-auto flex max-w-[1600px] items-end justify-center gap-3 overflow-hidden px-0 pb-0 sm:gap-4">
          {COLLAGE.map((c, i) => (
            <div key={c.src} className={`flex shrink-0 flex-col gap-3 sm:gap-4 ${i === 0 || i === 4 ? 'w-[22%] min-w-[140px] -mx-[4%] sm:mx-0 sm:w-[18%]' : 'w-[34%] min-w-[180px] sm:w-[22%]'} ${i === 1 ? 'hidden sm:flex' : ''} ${i === 3 ? 'hidden md:flex' : ''}`}>
              <Tile src={c.src} alt={c.alt} h={c.h} />
              {c.below && <Tile src={c.below.src} alt={c.below.alt} h={c.below.h} />}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function Tile({ src, alt, h }: { src: string; alt: string; h: string }) {
  return (
    <div className={`relative w-full overflow-hidden rounded-[22px] border-[3px] border-white bg-gray-100 shadow-[0_10px_30px_rgba(17,24,39,0.15)] ${h}`}>
      <Image src={src} alt={alt} fill sizes="(min-width: 768px) 22vw, 40vw" className="object-cover" priority />
    </div>
  )
}

/* ---------- Цэнхэр зурвас: хэвлэлийн бүх үйлчилгээ ---------- */

function ServicesBand() {
  return (
    <section className="px-5 pb-16 pt-12 sm:pb-20 sm:pt-16" style={{ background: BLUE }}>
      <div className="mx-auto grid max-w-[900px] items-center md:grid-cols-[1.15fr_1fr]">
        <div className="relative aspect-[4/3] overflow-hidden rounded-[24px] border-2 border-white/80 shadow-xl md:aspect-auto md:h-[340px]">
          <Image src="/print-landing/about-large.jpg" alt="BizPrint-ийн хэвлэлийн ажил" fill sizes="(min-width: 768px) 480px, 100vw" className="object-cover" />
        </div>
        <div className="relative -mt-10 rounded-[24px] p-6 text-white shadow-2xl sm:p-8 md:-ml-12 md:mt-0" style={{ background: INK }}>
          <h2 className="text-[22px] font-semibold leading-tight sm:text-[26px]">Хэвлэлийн бүх үйлчилгээ</h2>
          <p className="mt-3 text-[14px] leading-[1.65] text-gray-200">
            Нэрийн хуудас, туг далбаа, баннер, стикер, офсет хэвлэл — бизнесийн хэвлэлийг нэг дороос. Загваргүй бол дизайныг бид гаргана.
          </p>
          <p className="mt-3 text-[14px] leading-[1.65] text-gray-200">Дизайнаас хүлээлгэн өгөх хүртэл — таны брэндийг бүрэн хувцаслана.</p>
          <Link href="/shop" className="mt-5 inline-flex rounded-full border border-[#C9A36B] px-5 py-2 text-[13px] text-[#E8CFA4] transition-colors hover:bg-white/5">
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
      <ol className="mx-auto mt-10 grid max-w-[1000px] gap-8 sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map((s, i) => (
          <li key={s.t} className="text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full text-[17px] font-semibold" style={{ background: INK, color: '#5B8DEF' }}>{i + 1}</span>
            <h3 className="mt-4 text-[16px] font-semibold text-gray-900">{s.t}</h3>
            <p className="mx-auto mt-2 max-w-[230px] text-[13px] leading-[1.6] text-gray-600">{s.d}</p>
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
      <div className="mx-auto max-w-[1000px]">
        <h2 className="text-[clamp(1.5rem,3vw,2rem)] font-semibold tracking-[-0.02em]" style={{ color: INK }}>Дэлгүүр үзэх</h2>
        <p className="mt-1 text-[14px] text-gray-600">{CATS.length} ангиллын {TYPE_COUNT} гаруй бүтээгдэхүүнээс өөрт хэрэгтэйгээ сонгоорой.</p>
        <div className="mt-4">
          <OutlineButton href="/shop" size="sm">Бүгдийг харах <ArrowRight size={13} /></OutlineButton>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3">
          {CATS.map((c) => (
            <Link key={c} href={catHref(c)} className="group relative block aspect-square overflow-hidden rounded-[20px] bg-gray-100">
              <Image src={catImage(c)} alt={c} fill sizes="(min-width: 768px) 320px, 50vw" className="object-cover transition-transform duration-500 group-hover:scale-[1.04]" />
              <span className="absolute inset-0 bg-black/25 transition-colors duration-300 group-hover:bg-black/45" />
              <span className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-3 text-center">
                <span className="text-[15px] font-semibold text-white drop-shadow sm:text-[18px]">{c}</span>
                <span className="translate-y-1 rounded-full bg-white px-3 py-1 text-[12px] font-medium text-gray-900 opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">Одоо үзэх</span>
              </span>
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
        <ul className="mx-auto grid max-w-[1000px] gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map(({ Icon, t, d }) => (
            <li key={t} className="flex gap-3">
              <Icon size={34} strokeWidth={1.3} className="shrink-0 text-gray-700" />
              <span>
                <span className="block text-[14px] font-semibold text-gray-900">{t}</span>
                <span className="mt-1 block text-[12.5px] leading-[1.55] text-gray-600">{d}</span>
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
      <div className="relative mx-auto grid max-w-[1000px] gap-8 md:grid-cols-[1fr_1.2fr]">
        <div>
          <h2 className="text-[clamp(1.5rem,3vw,2rem)] font-semibold tracking-[-0.02em]" style={{ color: INK }}>Түгээмэл асуулт</h2>
          <p className="mt-1 text-[14px] text-gray-600">Захиалгын талаар хамгийн их асуудаг асуултууд.</p>
          <Link href="/faq" className="mt-3 inline-flex items-center gap-1 text-[13px] font-medium hover:underline" style={{ color: BLUE }}>Бүх асуулт <ArrowRight size={13} /></Link>
        </div>
        <ul className="divide-y divide-gray-200 border-y border-gray-200">
          {FAQ.map((f, i) => (
            <li key={f.q}>
              <button type="button" onClick={() => setOpen(open === i ? -1 : i)} aria-expanded={open === i} className="flex w-full items-center justify-between gap-4 py-4 text-left text-[15px] font-semibold text-gray-900">
                {f.q}
                <ChevronDown size={16} className={`shrink-0 transition-transform duration-300 ${open === i ? 'rotate-180' : ''}`} />
              </button>
              {open === i && <p className="pb-4 text-[14px] leading-[1.65] text-gray-600">{f.a}</p>}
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
        <Categories />
        <Features />
        <Faq />
      </main>
      <BlueFooter />
    </div>
  )
}
