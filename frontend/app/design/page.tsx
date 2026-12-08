import type { Metadata } from 'next'
import Link from 'next/link'
import { DESIGN_HELP, DESIGN_TOOLS } from '@/lib/design-tools'
import { BLUE } from '@/components/site/blue'

export const metadata: Metadata = {
  title: 'Загвар бүтээх — нэрийн хуудас, флаер, албан бланк, каталог өөрөө хий | BizPrint',
  description: 'Нэрийн хуудас, флаер, брошур, албан бланк, каталог, урилга, шошго, ролл-апын бэлэн загварыг сонгоод мэдээллээ бичнэ — хэвлэлд бэлэн файлаа шууд захиална.',
  alternates: { canonical: 'https://bizprint.mn/design' },
}

const WAYS = [
  { n: '1', title: 'Бэлэн загвараас', text: 'Доорх бүтээгчээс сонгоод нэр, утас, логогоо оруулна. Хэвлэлийн шаардлага (bleed, CMYK) автоматаар хангагдана.', href: '/zagvar', cta: 'Загвар үзэх' },
  { n: '2', title: 'Файлаа оруулах', text: 'Өөрийн бэлэн PDF, AI, CDR файлтай бол шууд оруулж үнээ бодуулна. Эх бэлтгэгч шалгаж өгнө.', href: '/orders/new', cta: 'Файл оруулах' },
  { n: '3', title: DESIGN_HELP.title, text: DESIGN_HELP.text, href: DESIGN_HELP.href, cta: 'Хүсэлт өгөх' },
]

export default function DesignHub() {
  const featured = DESIGN_TOOLS.filter((t) => t.featured)
  const rest = DESIGN_TOOLS.filter((t) => !t.featured)
  return (
    <main className="mx-auto w-full max-w-[1200px] px-4 pb-20 pt-10">
      <h1 className="text-[34px] font-semibold leading-tight text-gray-900 sm:text-[44px]">Загвар бүтээх</h1>
      <p className="mt-3 max-w-[640px] text-[17px] text-gray-600">Юу хэвлүүлэхээ сонго — бэлэн загвар нээгдэнэ. Мэдээллээ бичээд шууд захиална, дизайнер хүлээх хэрэггүй.</p>

      <section className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {featured.map((t) => (
          <Link key={t.href} href={t.href} className="group flex flex-col rounded-2xl border border-gray-200 bg-white p-5 transition hover:border-gray-300 hover:shadow-lg">
            <div className="flex items-center justify-between">
              <span className="text-[34px]">{t.emoji}</span>
              {t.badge && <span className="rounded-full bg-orange-50 px-2.5 py-0.5 text-[12.5px] font-semibold" style={{ color: BLUE }}>{t.badge}</span>}
            </div>
            <h2 className="mt-3 text-[19px] font-semibold text-gray-900">{t.title}</h2>
            <p className="mt-1 flex-1 text-[14.5px] leading-snug text-gray-500">{t.text}</p>
            <span className="mt-4 text-[15px] font-semibold" style={{ color: BLUE }}>Эхлэх →</span>
          </Link>
        ))}
      </section>

      <section className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {rest.map((t) => (
          <Link key={t.href} href={t.href} className="flex items-center gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3 transition hover:border-gray-300 hover:shadow-md">
            <span className="text-[24px]">{t.emoji}</span>
            <span className="min-w-0">
              <span className="block text-[16px] font-semibold text-gray-900">{t.title}</span>
              <span className="block truncate text-[13.5px] text-gray-500">{t.text}</span>
            </span>
          </Link>
        ))}
      </section>

      <h2 className="mt-14 text-[26px] font-semibold text-gray-900">Захиалах 3 арга</h2>
      <section className="mt-5 grid gap-4 md:grid-cols-3">
        {WAYS.map((w) => (
          <div key={w.n} className="flex flex-col rounded-2xl bg-gray-50 p-6">
            <span className="flex h-9 w-9 items-center justify-center rounded-full text-[16px] font-bold text-white" style={{ background: BLUE }}>{w.n}</span>
            <h3 className="mt-3 text-[18px] font-semibold text-gray-900">{w.title}</h3>
            <p className="mt-1 flex-1 text-[14.5px] text-gray-600">{w.text}</p>
            <Link href={w.href} className="mt-4 text-[15px] font-semibold hover:underline" style={{ color: BLUE }}>{w.cta} →</Link>
          </div>
        ))}
      </section>
    </main>
  )
}
