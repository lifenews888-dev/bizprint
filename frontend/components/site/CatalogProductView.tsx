'use client'

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { ChevronLeft, ChevronRight, FileUp, LayoutTemplate, PenTool } from 'lucide-react'
import ItemBuilder from './ItemBuilder'
import PrintBuilder from './PrintBuilder'
import PrepressPromo from './PrepressPromo'
import MugLogoPreview from './MugLogoPreview'
import ArtworkChoice, { EMPTY_ARTWORK, artworkError, artworkLabel, type Artwork } from './ArtworkChoice'
import { TypeGrid } from './ShopCatalog'
import { BLUE } from './blue'
import SignBuilder, { type Sign3DSpec, type SignDesignLink } from './SignBuilder'
import type { Sign3DApi } from './Sign3DPreview'
import { apiFetch, getToken } from '@/lib/api'
import { uploadPrintFile } from '@/lib/print-upload'
import { useStore } from '@/lib/store'
import { catalog, familiesOfType, fmt, fromPrice, getItem, getType, isQuoteType, typeFromPrice, type Item, type Line, type Priced, type ProductType } from '@/lib/pricing'
import { MATERIALS_CAT, productsOfCat, productsOfSub, type CatalogProduct } from '@/lib/pricing/taxonomy'
import { cartItemFor, notifyCartAdded } from '@/lib/pricing/cart'
import { PENDING_ARTWORK, tplCatsFor, type PendingArtwork } from '@/lib/tpl/catalog'

export { TypeGrid }

/**
 * Албан үнийн жагсаалтаас үүссэн дэлгүүрийн барааны хуудас (pricing_mode = 'catalog') — umbverto-bizprint.odoo.com загвар:
 * breadcrumb, зураг зүүн талд, нэр/тайлбар/нөхцөл/үнэ/«Сонголт»/тоо/«Сагсанд нэмэх» баруун талд, доор «Үзүүлэлтүүд».
 * Үнэ, сонголт нь /quote тооцоолууртай нэг эх сурвалжаас (lib/pricing) бодогдоно.
 */
/** Тоо ширхэг, сонголтоор үнийн хүснэгт (Vistaprint «Quantity / price») */
function priceRows(items: Item[]): Array<[string, string, string]> {
  const rows: Array<[string, string, string]> = []
  for (const it of items) {
    const name = it.option || it.family
    if (it.tiers?.length) {
      for (const t of it.tiers) rows.push([name, `${t.min.toLocaleString('en-US')}+ ш`, `${fmt(t.inc)} / ш`])
    } else if (it.unit === 'm2' && it.presets?.some((x) => x.inc)) {
      for (const x of it.presets.filter((x) => x.inc)) rows.push([name, `${x.w} × ${x.h} м`, `${fmt(x.inc!)} / ш`])
      const f = fromPrice(it)
      rows.push([name, 'Өөр хэмжээ', `${fmt(f.inc)} / ${f.per}`])
    } else if (it.unit === 'pack' && it.pack) {
      rows.push([name, `${it.pack.toLocaleString('en-US')} ш`, `${fmt(it.inc)} (${fmt(Math.round(it.inc / it.pack))} / ш)`])
    } else {
      const f = fromPrice(it)
      rows.push([name, it.min ? `${it.min}+ ${f.per}` : `1 ${f.per}`, `${fmt(f.inc)} / ${f.per}`])
    }
  }
  return rows
}

const PATHS = (tplHref: string | undefined) => [
  ...(tplHref ? [{ icon: LayoutTemplate, title: 'Бэлэн загвараас', text: 'Загвар сонгоод мэдээллээ бичнэ — хэвлэлд бэлэн файл автоматаар гарна.', href: tplHref, cta: 'Загвар үзэх' }] : []),
  { icon: FileUp, title: 'Өөрийн файлаар', text: 'PDF, AI, CDR, PSD файлаа захиалахдаа шууд хуулна. Бид хэвлэхийн өмнө шалгана.', href: '#artwork', cta: 'Файлаа оруулах' },
  { icon: PenTool, title: 'Дизайн захиалах', text: 'Файлгүй бол манай дизайнер танд зориулж шинээр хийж, батлуулна.', href: '#artwork', cta: 'Загвар гаргуулах' },
]

export default function CatalogProductView({ type, productId }: { type: CatalogProduct | ProductType; productId?: string }) {
  // м²-аар бодогддог хаягийн хуудсанд 3D загвар (SignBuilder design горим)
  const lettersType = getType('letters')
  const signDesign = useRef<{ note: string; spec: Sign3DSpec | null; api: Sign3DApi | null }>({ note: '', spec: null, api: null })
  const designLink = useMemo<SignDesignLink>(() => ({ onNote: (n, spec) => { signDesign.current.note = n; signDesign.current.spec = spec }, onApi: (a) => { signDesign.current.api = a } }), [])
  const [img, setImg] = useState(0)
  // Meta Pixel: барааны хуудас үзсэн
  useEffect(() => {
    try { window.fbq?.('track', 'ViewContent', { content_ids: [String(productId || type.name)], content_name: type.name, content_type: 'product', content_category: type.cat, currency: 'MNT' }) } catch {}
  }, [type.name, type.cat, productId])
  // ?code=BP-005 — тухайн сонголтыг урьдчилан сонгоно (Facebook каталог, тооцоолуураас ирэх холбоос)
  const code = useSyncExternalStore(
    () => () => {},
    () => new URLSearchParams(window.location.search).get('code') || '',
    () => '',
  )
  const { addToCart } = useStore()
  const [artwork, setArtwork] = useState<Artwork>(EMPTY_ARTWORK)
  // Хэвлэлгүй бараа материал (хөл, иш, суурь, бэхэлгээ) — эх файлын алхам шаардлагагүй
  const noArt = type.cat === MATERIALS_CAT
  // Бэлэн загвартай бодит бараа (цом, өргөмжлөл, медаль): эх файлын сонголт заавал биш — лого, бичвэрийг захиалгын дараа авна
  const optArt = /бэлэн загвар/i.test(type.name) || type.slug === 'medal'
  const skipArt = noArt || (optArt && !artwork.mode)
  const artLabel = noArt ? 'Бараа материал' : skipArt ? 'Лого, бичвэрийг захиалгын дараа илгээнэ' : artworkLabel(artwork)
  // «Бэлэн загвараас» зөвхөн тухайн төрлийн идэвхтэй загвар байвал (жишээ/нуусан загвар үйлчлүүлэгчид харагдахгүй)
  const isBizcard = type.slug === 'bizcard' || type.catSlug === 'business-card'
  const [hasTemplates, setHasTemplates] = useState(isBizcard)
  useEffect(() => {
    if (isBizcard || !type.catSlug) return
    let live = true
    apiFetch<unknown[]>(`/templates?category=${encodeURIComponent(type.catSlug)}`, { auth: false })
      .then((d) => { if (live) setHasTemplates(Array.isArray(d) && d.length > 0) })
      .catch(() => {})
    return () => { live = false }
  }, [isBizcard, type.catSlug])
  // /zagvar загварчлагчаас ирсэн хэвлэлийн PDF — эх файлын алхмыг бөглөөд ирнэ
  useEffect(() => {
    if (noArt) return
    try {
      const p = JSON.parse(sessionStorage.getItem(PENDING_ARTWORK) || 'null') as PendingArtwork | null
      if (!p || Date.now() - p.at > 60 * 60 * 1000 || (p.product !== type.slug && !('sub' in type && type.sub === p.product))) return
      sessionStorage.removeItem(PENDING_ARTWORK)
      setArtwork({ mode: 'ready', files: p.files, note: p.note, template: p.template })
    } catch { /* */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type.slug])
  // Хялбар загварчлагчийн (/zagvar) загвартай бараа: брошур, бланк, постер, наалт, баннер…
  const tplCats = tplCatsFor('sub' in type && type.sub ? type.sub : type.slug)
  const tplHref = isBizcard ? '/business-cards' : tplCats.length ? `/zagvar?cat=${tplCats[0]}` : hasTemplates ? `/templates?cat=${type.catSlug}` : undefined
  const [uploading, setUploading] = useState(false)
  const [artErr, setArtErr] = useState('')
  const fp = typeFromPrice(type)
  const quote = isQuoteType(type)
  const sub = 'sub' in type ? type : undefined
  const siblings = sub ? productsOfSub(sub.sub).filter((t) => t.slug !== type.slug) : []
  const related = [...siblings, ...productsOfCat(type.cat).filter((t) => t.slug !== type.slug && !siblings.includes(t))].slice(0, 8)
  const families = familiesOfType(type)
  const items = type.codes.map((c) => getItem(c)).filter((i): i is Item => !!i && i.family !== 'Тугны суурь, иш' && i.family !== 'Стендний хөл')
  const rows = quote || type.books || type.external || type.print ? [] : priceRows(items.length ? items : type.codes.map((c) => getItem(c)!).filter(Boolean))
  const needs = items.find((i) => i.needs)?.needs

  const add = async (line: Line, p: Priced) => {
    const e = (skipArt ? null : artworkError(artwork, uploading))
    if (!e && signDesign.current.note) {
      // 3D загвар: тэмдэглэл + (нэвтэрсэн бол) харагдацын зураг
      const extra: Array<{ url: string; name: string; size: number }> = []
      if (getToken() && signDesign.current.api) {
        try { extra.push(await uploadPrintFile(new File([await signDesign.current.api.snapshot()], "3d-hayag.png", { type: 'image/png' }))) } catch { /* зураггүй үргэлжилнэ */ }
      }
      return addWithArt(line, p, extra, signDesign.current.note, signDesign.current.spec)
    }
    return addWithArt(line, p, [], '', null)
  }
  const addWithArt = async (line: Line, p: Priced, extra: Array<{ url: string; name: string; size: number }>, designNote: string, sign3d: Sign3DSpec | null) => {
    const e = (skipArt ? null : artworkError(artwork, uploading))
    if (e) {
      setArtErr(e)
      // Алдааны бичиг эх файлын хэсгийн доор гардаг — утсан дээр харагдахаар тэр бичиг рүү гүйлгэнэ
      setTimeout(() => (document.getElementById('artwork-error') || document.getElementById('artwork'))?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50)
      return
    }
    setArtErr('')
    const base = cartItemFor(type, line, p, productId)
    // эх файлын сонголт мөр бүрт — өөр файлтай ижил барааг сагсанд тусдаа мөр болгоно
    const tag = artwork.files.map((f) => f.url).join('|') + artwork.mode + artwork.note
    let h = 0
    for (let i = 0; i < tag.length; i++) h = (h * 31 + tag.charCodeAt(i)) | 0
    const c = {
      ...base,
      item: {
        ...base.item,
        id: `${base.item.id}:a${(h >>> 0).toString(36)}`,
        name: `${base.item.name} · ${artLabel}`,
        specs: { ...base.item.specs, product_name: type.name, artwork: { mode: skipArt && !noArt ? 'later' : artwork.mode, files: [...artwork.files, ...extra], note: [artwork.note.trim(), designNote].filter(Boolean).join(' · ') }, ...(sign3d ? { sign3d } : {}) },
      },
    }
    addToCart(c.item, c.qty)
    notifyCartAdded({ ...c.added, detail: `${c.added.detail} · ${artLabel}` })
    setArtwork(EMPTY_ARTWORK)
    try {
      const u = JSON.parse(localStorage.getItem('user') || '{}')
      if (u?.id && productId) {
        await apiFetch<void>('/cart/items', { method: 'POST', body: { product_id: productId, quantity: p.cartQty, unit_price: c.item.price, specs: c.item.specs } })
      }
    } catch {}
  }

  /** Хаягийн тооцоолуур: олон мөрийг нэг дор сагсанд (эх файлын сонголт бүгдэд ижил) */
  const addMany = (groups: Array<{ line: Line; priced: Priced }>, note: string, extra: Array<{ url: string; name: string; size: number }> = [], sign3d: Sign3DSpec | null = null) => {
    const e = (skipArt ? null : artworkError(artwork, uploading))
    if (e) {
      setArtErr(e)
      setTimeout(() => (document.getElementById('artwork-error') || document.getElementById('artwork'))?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50)
      return
    }
    setArtErr('')
    const art = { mode: skipArt && !noArt ? 'later' : artwork.mode, files: [...artwork.files, ...extra], note: [artwork.note.trim(), note].filter(Boolean).join(' · ') }
    let loggedIn = false
    try { loggedIn = !!JSON.parse(localStorage.getItem('user') || '{}')?.id } catch {}
    for (const g of groups) {
      const base = cartItemFor(type, g.line, g.priced, productId)
      const item = { ...base.item, name: `${base.item.name} · ${artLabel}`, specs: { ...base.item.specs, product_name: type.name, artwork: art, ...(sign3d ? { sign3d } : {}) } }
      addToCart(item, base.qty)
      if (loggedIn && productId) void apiFetch<void>('/cart/items', { method: 'POST', body: { product_id: productId, quantity: g.priced.cartQty, unit_price: item.price, specs: item.specs } }).catch(() => {})
    }
    const sum = groups.reduce((s, g) => s + g.priced.inc, 0)
    notifyCartAdded({ name: type.name, detail: `${groups.length} мөр · ${artLabel}`, price: sum, image: type.img[0], qty: 1 })
    setArtwork(EMPTY_ARTWORK)
  }

  const specs: Array<[string, string]> = [
    ['Ангилал', type.cat],
    ...families
      .map((f) => [f.name, [...new Set(f.items.map((i) => [i.option, i.pack ? `${i.pack.toLocaleString('en-US')} ш` : ''].filter(Boolean).join(' · ')).filter(Boolean))].join(', ')] as [string, string])
      .filter(([, v]) => v),
    ['Хугацаа', catalog.delivery.time],
    ['Хүргэлт', `Улаанбаатар хотод, эсвэл ${catalog.delivery.pickup}`],
    ['Үнэ', `НӨАТ орсон · ${catalog.version}`],
  ]

  return (
    <div className="bg-white">
      <div className="mx-auto max-w-[1240px] px-4 pb-12 pt-6 sm:px-6">
        <nav className="mb-5 flex flex-wrap items-center gap-2 text-[16px]" aria-label="Байршил">
          <Link href="/shop" className="hover:underline" style={{ color: BLUE }}>Бүх бараа</Link>
          <span className="text-gray-400">/</span>
          <Link href={`/shop/category/${type.catSlug}`} className="hover:underline" style={{ color: BLUE }}>{type.cat}</Link>
          <span className="text-gray-400">/</span>
          {sub && sub.subName !== type.name && (
            <>
              <Link href={`/shop/category/${type.catSlug}#${sub.sub}`} className="hover:underline" style={{ color: BLUE }}>{sub.subName}</Link>
              <span className="text-gray-400">/</span>
            </>
          )}
          <span className="text-gray-700">{type.name}</span>
        </nav>

        <div className="grid items-start gap-8 md:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] md:gap-12">
          {/* Зураг */}
          <div className="md:sticky md:top-24">
            <div className="relative aspect-square overflow-hidden rounded-md bg-gray-100">
              <Image src={type.img[img]} alt={type.name} fill priority sizes="(min-width: 768px) 50vw, 100vw" className="object-cover" />
              {type.img.length > 1 && (
                <>
                  <button type="button" aria-label="Өмнөх" onClick={() => setImg((i) => (i + type.img.length - 1) % type.img.length)}
                    className="absolute left-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 shadow hover:bg-white">
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button type="button" aria-label="Дараах" onClick={() => setImg((i) => (i + 1) % type.img.length)}
                    className="absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 shadow hover:bg-white">
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </>
              )}
            </div>
            {type.img.length > 1 && (
              <div className="mt-3 flex gap-2">
                {type.img.map((src, i) => (
                  <button key={src} type="button" onClick={() => setImg(i)} aria-label={`Зураг ${i + 1}`}
                    className={`relative h-16 w-16 overflow-hidden rounded-md border-2 ${i === img ? 'border-[#D9531F]' : 'border-transparent'}`}>
                    <Image src={src} alt="" fill sizes="64px" className="object-cover" />
                  </button>
                ))}
              </div>
            )}
            {type.slug.startsWith('mug-shaazan-ayaga') && <MugLogoPreview initial={type.slug.replace('mug-shaazan-ayaga-', '')} />}
          </div>

          {/* Мэдээлэл ба захиалга */}
          <div>
            <h1 data-keep-size className="text-[34px] font-normal leading-tight tracking-[-0.01em] text-gray-900">{type.name}</h1>
            {type.about && <p className="mt-2 text-[16px] leading-[1.6] text-gray-600">{type.about}</p>}
            {quote ? (
              <QuoteBox name={type.name} code={items[0]?.code || type.codes[0]} />
            ) : (
            <p className="mt-3 text-[16px] text-gray-600">
              <span className="font-bold text-gray-900">{fmt(fp.inc)} / {fp.per}-аас</span> · НӨАТ орсон. Сонголтоо хийхэд үнэ автоматаар шинэчлэгдэнэ.
            </p>
            )}
            <ul className={`mt-3 list-disc space-y-1 pl-5 text-[16px] leading-[1.55] text-gray-700 ${quote ? 'hidden' : ''}`}>
              {noArt ? (
                <li>Хэвлэлгүй бараа материал — эх файл шаардлагагүй, сонголтоо хийгээд шууд захиална.</li>
              ) : (
                <>
                  <li>Файл бэлэн бол захиалахдаа шууд хуулна — хэвлэхийн өмнө манай эх бэлтгэлийн ажилтан шалгана.</li>
                  <li>Файлгүй бол чатаар зөвлөгөө авах эсвэл загвар гаргуулна — загварыг батлуулсны дараа хэвлэнэ.</li>
                </>
              )}
              <li>Хүргэлт Улаанбаатар хотод, эсвэл Логос Төвөөс очиж авна.</li>
            </ul>

            {type.slug === 'bizcard' && (
              <Link href="/business-cards" className="mt-4 flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-left transition-colors hover:bg-[#D9531F]/5" style={{ borderColor: BLUE }}>
                <span>
                  <span className="block text-[16px] font-medium text-gray-900">Файлгүй юу? 389 бэлэн загвараас сонгоорой</span>
                  <span className="block text-[14px] text-gray-600">Мэдээлэл, логогоо өгөхөд эх бэлтгэлийг бид хийнэ</span>
                </span>
                <ChevronRight className="h-5 w-5 shrink-0" style={{ color: BLUE }} />
              </Link>
            )}

            <div id="artwork" className={`mt-5 scroll-mt-24 ${noArt || quote ? 'hidden' : ''}`}>
              {optArt && <p className="mb-2 rounded-lg bg-green-50 p-2.5 text-[14px] text-green-800">Шууд захиалж болно — лого, нэр, бичвэрээ одоо хавсаргах эсвэл захиалгын дараа манай ажилтанд илгээнэ.</p>}
              <ArtworkChoice
                value={artwork}
                onChange={(a) => { setArtwork(a); setArtErr('') }}
                onUploading={setUploading}
                productName={type.name}
                templatesHref={tplHref}
              />
              {artErr && <p id="artwork-error" role="alert" className="mt-2 rounded-lg bg-red-50 p-2.5 text-[14px] text-red-700">{artErr}</p>}
            </div>
            <div id="order" className="mt-5 scroll-mt-24">
              {quote ? null : type.print ? (
                <PrintBuilder key={type.slug} type={type} actionLabel="Сагсанд нэмэх" onAction={add} />
              ) : 'family' in type && (type.family === 'Товгор үсэг' || type.family === 'Биет үсэг') ? (
                <SignBuilder key={code} type={type} onAdd={addMany} initialCode={code || undefined} />
              ) : type.slug === 'letters' ? (
                <>
                  <SignBuilder key={code} type={type} onAdd={addMany} initialCode={code || undefined} />
                  <details className="mt-4 rounded-2xl border border-gray-200 p-4" open={!!code && getItem(code)?.unit === 'm2'}>
                    <summary className="cursor-pointer text-[16px] font-medium text-gray-900">Бусад хийц — нерж, хөнгөн цагаан, төмөр лист, PVC (м²-аар)</summary>
                    <div className="mt-4"><ItemBuilder key={code} types={[type]} initialCode={code || undefined} actionLabel="Сагсанд нэмэх" onAction={add} layout="product" /></div>
                  </details>
                </>
              ) : (
                <>
                  {'sub' in type && type.sub === 'letters' && lettersType && (
                    <div className="mb-5"><SignBuilder type={lettersType} onAdd={() => {}} design={designLink} /></div>
                  )}
                  <ItemBuilder key={code} types={[type]} initialCode={code || undefined} actionLabel="Сагсанд нэмэх" onAction={add} layout="product" />
                </>
              )}
            </div>
            <p className={`mt-4 text-[13.5px] text-gray-500 ${quote ? 'hidden' : ''}`}>
              Олон бараа хамт бодох бол <Link href={`/quote?cat=${type.catSlug}`} className="underline">үнийн тооцоолуур</Link>.
            </p>
          </div>
        </div>
      </div>

      {/* Ном, каталогийн эх бэлтгэлийн сурталчилгаа — зөвхөн олон нүүртэй хэвлэлд (флаер, постер мэт хуудсан хэвлэлд биш) */}
      {type.print && !type.print.sheet && <PrepressPromo slug={type.slug} />}

      <section className={`border-t border-gray-200 bg-gray-50 ${quote ? 'hidden' : ''}`}>
        <div className="mx-auto max-w-[1240px] px-4 py-10 sm:px-6">
          <h2 className="text-[30px] font-normal text-gray-900">Хэрхэн захиалах вэ?</h2>
          <div className={`mt-5 grid gap-4 ${tplHref ? "md:grid-cols-3" : "md:grid-cols-2"}`}>
            {PATHS(tplHref).map((p) => (
              <Link key={p.title} href={p.href} className="group flex flex-col rounded-xl border border-gray-200 bg-white p-5 transition-shadow hover:shadow-[0_8px_24px_rgba(17,24,39,0.08)]">
                <p.icon className="h-7 w-7" style={{ color: BLUE }} />
                <span className="mt-3 text-[19px] font-medium text-gray-900">{p.title}</span>
                <span className="mt-1 flex-1 text-[15.5px] leading-[1.55] text-gray-600">{p.text}</span>
                <span className="mt-3 text-[15px] font-medium group-hover:underline" style={{ color: BLUE }}>{p.cta} →</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {rows.length > 0 && (
        <section className="border-t border-gray-200">
          <div className="mx-auto max-w-[1240px] px-4 py-10 sm:px-6">
            <h2 className="text-[30px] font-normal text-gray-900">Үнийн хүснэгт</h2>
            <p className="mt-1 text-[15px] text-gray-500">Олон ширхэг авах тусам нэгжийн үнэ буурна · НӨАТ орсон</p>
            <div className="mt-5 max-w-[820px] overflow-x-auto rounded-lg border border-gray-200">
              <table className="w-full text-left text-[16px]">
                <thead className="bg-gray-50 text-[14px] uppercase tracking-[0.06em] text-gray-500">
                  <tr><th className="px-4 py-3 font-medium">Сонголт</th><th className="px-4 py-3 font-medium">Тоо</th><th className="px-4 py-3 text-right font-medium">Үнэ</th></tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {rows.map(([a, b, c], i) => (
                    <tr key={i}><td className="px-4 py-3 text-gray-900">{a}</td><td className="px-4 py-3 text-gray-600">{b}</td><td className="whitespace-nowrap px-4 py-3 text-right font-medium text-gray-900">{c}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      <section className="border-t border-gray-200">
        <div className="mx-auto max-w-[1240px] px-4 py-10 sm:px-6">
          <h2 className="text-[30px] font-normal text-gray-900">Үзүүлэлтүүд</h2>
          <dl className="mt-5 max-w-[620px] divide-y divide-gray-200 border-b border-gray-200">
            {specs.map(([k, v]) => (
              <div key={k} className="grid grid-cols-[140px_1fr] gap-4 py-3 text-[16px]">
                <dt className="text-gray-900">{k}</dt>
                <dd className="text-right text-gray-600">{v}</dd>
              </div>
            ))}
          </dl>
          {needs && (
            <div className="mt-6 max-w-[620px] rounded-lg border border-gray-200 p-4">
              <p className="text-[15px] font-medium text-gray-900">Захиалахад бэлтгэх мэдээлэл</p>
              <p className="mt-1 text-[15.5px] leading-[1.6] text-gray-600">{needs}</p>
            </div>
          )}
        </div>
      </section>

      {related.length > 0 && (
        <section className="mx-auto max-w-[1240px] px-4 pb-16 sm:px-6">
          <h2 className="mb-5 text-[26px] font-normal text-gray-900">{sub ? `${sub.subName}, ${type.cat}` : type.cat}: бусад бараа</h2>
          <TypeGrid types={related} />
        </section>
      )}
    </div>
  )
}

/** Үнэгүй бараа: чат, Messenger, утсаар үнийн санал авах */
function QuoteBox({ name, code }: { name: string; code: string }) {
  const [copied, setCopied] = useState(false)
  const msg = `Сайн байна уу, «${name}» (${code}) барааны үнийн санал авъя. Тоо ширхэг: `
  const openChat = async () => {
    try { await navigator.clipboard.writeText(msg); setCopied(true) } catch { /* */ }
    window.dispatchEvent(new Event('bizprint:open-chat'))
  }
  return (
    <div id="quote" className="mt-4 scroll-mt-24 rounded-2xl border border-gray-200 bg-gray-50 p-4">
      <p className="text-[16px] font-medium text-gray-900">Үнийн санал авч захиална</p>
      <p className="mt-1 text-[14.5px] leading-[1.55] text-gray-600">Энэ барааны үнэ тоо ширхэг, өнгө, лого хэвлэлээс хамаарна. Барааны код <b className="text-gray-900">{code}</b>-ыг хэлээд үнийн санал аваарай.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={openChat} className="inline-flex h-11 items-center rounded-full px-5 text-[15px] font-medium text-white hover:bg-[#B8431A]" style={{ background: BLUE }}>Үнийн санал авах</button>
        <a href="https://m.me/bizprintpro" target="_blank" rel="noopener noreferrer" className="inline-flex h-11 items-center rounded-full border border-gray-300 bg-white px-5 text-[15px] text-gray-800 hover:border-gray-400">Messenger</a>
        <a href="tel:72000444" className="inline-flex h-11 items-center rounded-full border border-gray-300 bg-white px-5 text-[15px] text-gray-800 hover:border-gray-400">7200-0444</a>
      </div>
      {copied && <p className="mt-2 text-[13.5px] text-green-700">Асуух мессеж хуулагдлаа — чатанд буулгаад тоо ширхгээ нэмээрэй.</p>}
    </div>
  )
}
