'use client'

import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { useSiteSettings } from '@/contexts/SiteSettingsContext'
import { usePathname } from 'next/navigation'
import { stickyCtaVisible } from '@/components/MobileStickyCTA'

/**
 * Гадны чатботыг /admin/chatbot-д тавьсан embed кодоор харуулна.
 *
 * yria.mn: түүний widget.js нь `Content-Type: text/html` + `nosniff`-тэй ирдэг тул
 * хөтөч скриптийг ажиллуулахгүй (товч огт гарахгүй байсан). Тэр скрипт зөвхөн
 * `https://yria.mn/widget/<business-id>` iframe нээдэг тул бид товч, цонхыг өөрсдөө
 * зурж iframe-ийг шууд ачаална. Бусад үйлчилгээний кодыг хуучин аргаар script болгон оруулна.
 *
 * Утсан дээр бүтэн дэлгэцээр нээгдэнэ. yria iframe нь толгойгоо өөрөө нууна (энд манай брэнд толгой бий).
 * `window.dispatchEvent(new Event('bizprint:open-chat'))` — сайтын аль ч хэсгээс чатыг нээнэ.
 * /admin/* дээр харуулахгүй.
 */
/** Ажилтан, түншийн самбарт үйлчлүүлэгчийн чат хэрэггүй — доод цэсийг дардаг */
const STAFF_AREAS = ['/admin', '/dashboard/vendor', '/dashboard/factory', '/dashboard/delivery', '/designer', '/courier', '/supplier', '/sales']
const inStaffArea = (p: string) => STAFF_AREAS.some((a) => p === a || p.startsWith(a + '/'))

export default function ChatbotEmbed() {
  const { settings } = useSiteSettings()
  const code: string = settings?.chatbot_embed_code || ''
  // Зөвхөн хөтөч дээр задлана (SSR-тэй hydration зөрөхгүй)
  const isClient = useSyncExternalStore(noop, () => true, () => false)
  const parsed = useMemo<ParsedEmbed | null>(() => {
    if (!isClient || !code.trim() || inStaffArea(window.location.pathname)) return null
    return parseEmbed(code)
  }, [isClient, code])

  const yria = parsed ? yriaTarget(parsed) : null

  useEffect(() => {
    if (!parsed || yria) return
    const MARK = 'data-chatbot-embed'
    document.querySelectorAll(`script[${MARK}]`).forEach(el => el.remove())
    const script = document.createElement('script')
    script.setAttribute(MARK, '1')
    if (parsed.src) script.src = parsed.src
    if (parsed.async) script.async = true
    if (parsed.defer) script.defer = true
    for (const [k, v] of Object.entries(parsed.attrs)) script.setAttribute(k, v)
    if (parsed.inline) script.text = parsed.inline
    document.head.appendChild(script)
    return () => { document.querySelectorAll(`script[${MARK}]`).forEach(el => el.remove()) }
  }, [parsed, yria])

  if (!yria) return null
  return <YriaChat url={yria.url} />
}

function YriaChat({ url }: { url: string }) {
  const [open, setOpen] = useState(false)
  const [loaded, setLoaded] = useState(false) // iframe-ийг анх нээх үед л ачаална
  const [unread, setUnread] = useState(0)

  useEffect(() => {
    const w = window as unknown as { __bizprintChat?: boolean }
    w.__bizprintChat = true
    const onOpen = () => { setLoaded(true); setOpen(true) }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    // Чатаас ирэх дохио: ажилтан хариулахад (цонх хаалттай бол) тоолуур
    const onMsg = (e: MessageEvent) => {
      let fromChat = false
      try { fromChat = new URL(url).origin === e.origin } catch { /* ignore */ }
      if (!fromChat || !e.data || typeof e.data !== 'object') return
      if (e.data.yria === 'unread') setUnread(n => n + 1)
      if (e.data.yria === 'close') setOpen(false)
    }
    window.addEventListener('bizprint:open-chat', onOpen)
    window.addEventListener('keydown', onKey)
    window.addEventListener('message', onMsg)
    return () => { w.__bizprintChat = false; window.removeEventListener('bizprint:open-chat', onOpen); window.removeEventListener('keydown', onKey); window.removeEventListener('message', onMsg) }
  }, [url])

  // Утсан дээр чат бүтэн дэлгэцээр нээгдэх тул ар талын хуудсыг гүйлгэхгүй
  useEffect(() => {
    if (!open) return
    setUnread(0)
    if (!window.matchMedia('(max-width: 767px)').matches) return
    const html = document.documentElement
    const prev = html.style.overflow
    html.style.overflow = 'hidden'
    return () => { html.style.overflow = prev }
  }, [open])

  const toggle = () => { setLoaded(true); setOpen(o => !o) }
  // Утсан дээр доод самбарт «Чатаар» товч байгаа хуудсанд хөвөгч бөмбөлгийг нууна —
  // бөмбөлөг үнэ, товч зэрэг агуулгыг дардаг байсан. Чат нээлттэй үед хаах товчоор харагдана.
  const pathname = usePathname() || '/'
  const hideLauncherMobile = stickyCtaVisible(pathname) && !open
  if (inStaffArea(pathname)) return null

  return (
    <>
      <div
        role="dialog"
        aria-label="BizPrint чат"
        aria-hidden={!open}
        className={`fixed inset-0 z-[4002] flex h-[100dvh] w-full flex-col overflow-hidden bg-white transition-all duration-200 md:inset-auto md:bottom-[92px] md:right-6 md:z-[4000] md:h-[min(680px,calc(100dvh-120px))] md:w-[390px] md:origin-bottom-right md:rounded-[22px] md:shadow-[0_24px_70px_rgba(17,24,39,0.28)] md:ring-1 md:ring-black/5 ${open ? 'translate-y-0 opacity-100 md:scale-100' : 'pointer-events-none invisible translate-y-4 opacity-0 md:translate-y-0 md:scale-95'}`}
      >
        <div className="flex shrink-0 items-center gap-3 bg-gradient-to-r from-[#F08156] to-[#D9531F] px-4 py-3 pt-[max(12px,env(safe-area-inset-top))] text-white">
          <img src="/brand/bizprint-mark-256.png" alt="" width={36} height={36} className="h-9 w-9 rounded-[10px] ring-2 ring-white/40" />
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-semibold leading-tight">BizPrint туслах</p>
            <p className="flex items-center gap-1.5 text-[12px] text-white/85">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" /> Онлайн · үнэ, захиалга, хүргэлт
            </p>
          </div>
          <button type="button" onClick={() => setOpen(false)} aria-label="Хаах"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 hover:bg-white/25">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
          </button>
        </div>
        {loaded && (
          <iframe src={url} title="BizPrint чат" allow="clipboard-write" className="min-h-0 w-full flex-1 border-0" />
        )}
      </div>

      <button
        type="button"
        onClick={toggle}
        aria-label={open ? 'Чат хаах' : 'Чат нээх'}
        aria-expanded={open}
        className={`group fixed bottom-[88px] right-4 z-[4001] md:bottom-5 ${hideLauncherMobile || open ? 'hidden md:flex' : 'flex'} h-[52px] w-[52px] md:h-[60px] md:w-[60px] items-center justify-center rounded-full bg-gradient-to-br from-[#F08156] to-[#D9531F] text-white shadow-[0_14px_34px_rgba(139,92,246,0.40)] transition-transform hover:scale-105 sm:right-6`}
      >
        {!open && <span className="absolute inset-0 animate-ping rounded-full bg-[#D9531F]/30 [animation-duration:2.6s]" />}
        {!open && unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 min-w-[20px] rounded-full border-2 border-white bg-red-500 px-1 text-center text-[11px] font-bold leading-[16px]">{unread > 9 ? '9+' : unread}</span>
        )}
        {open ? (
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
        ) : (
          <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" className="relative"><path d="M12 3C6.48 3 2 6.58 2 11c0 2.12 1.02 4.06 2.72 5.5L4 21l4.75-1.98c1.02.3 2.11.48 3.25.48 5.52 0 10-3.58 10-8s-4.48-8-10-8z" /></svg>
        )}
      </button>
    </>
  )
}

const noop = () => () => {}

interface ParsedEmbed {
  src: string | null
  defer: boolean
  async: boolean
  attrs: Record<string, string>
  inline: string | null
}

/** yria.mn/widget.js → https://yria.mn/widget/<uuid>[?color=] */
function yriaTarget(p: ParsedEmbed): { url: string } | null {
  if (!p.src) return null
  let u: URL
  try { u = new URL(p.src) } catch { return null }
  if (!/(^|\.)yria\.mn$/i.test(u.hostname) || !u.pathname.endsWith('/widget.js')) return null
  const id = String(p.attrs['data-business-id'] || '').match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i)
  if (!id) return null
  const color = p.attrs['data-color']
  return { url: `${u.origin}/widget/${id[0].toLowerCase()}${color ? `?color=${encodeURIComponent(color)}` : ''}` }
}

/** `<script ...>` HTML мөрөөс src / defer / async / data-* авна. */
function parseEmbed(raw: string): ParsedEmbed | null {
  try {
    const tpl = document.createElement('template')
    tpl.innerHTML = raw.trim()
    const tag = tpl.content.querySelector('script')
    if (!tag) return null
    const attrs: Record<string, string> = {}
    for (const attr of Array.from(tag.attributes)) {
      if (attr.name.startsWith('data-')) attrs[attr.name] = attr.value
    }
    return {
      src: tag.getAttribute('src'),
      defer: tag.hasAttribute('defer'),
      async: tag.hasAttribute('async'),
      attrs,
      inline: tag.getAttribute('src') ? null : tag.textContent,
    }
  } catch {
    return null
  }
}
