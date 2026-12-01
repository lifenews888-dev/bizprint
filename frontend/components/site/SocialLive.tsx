'use client'

import { useEffect, useRef, useState } from 'react'

/*
 * Сайтын доод хэсэгт манай сошиал хуудсууд шууд (лайв) харагдана.
 * Facebook, Instagram, TikTok, YouTube-ийн албан ёсны embed — шинэ пост тавихад автоматаар шинэчлэгдэнэ.
 * Хуудас хурдан ачаалахын тулд хэрэглэгч энэ хэсэг хүртэл гүйлгэх үед л iframe-ийг ачаална.
 */

const FB = 'https://www.facebook.com/bizprintpro'
const IG = 'bizprintpro25'
const TT = 'bizprintmn'
const YT_UPLOADS = 'UUljqIM0dh5CwUTmgLD8SAlA' // @BizPrin сувгийн бүх бичлэг

type Card = { id: string; name: string; handle: string; href: string; color: string; src: string; height: number }

const CARDS: Card[] = [
  {
    id: 'fb', name: 'Facebook', handle: 'Biz print pro', href: FB, color: '#1877F2', height: 520,
    src: `https://www.facebook.com/plugins/page.php?href=${encodeURIComponent(FB)}&tabs=timeline&width=500&height=520&small_header=true&adapt_container_width=true&hide_cover=false&show_facepile=false`,
  },
  { id: 'ig', name: 'Instagram', handle: `@${IG}`, href: `https://instagram.com/${IG}`, color: '#E1306C', height: 520, src: `https://www.instagram.com/${IG}/embed` },
  { id: 'tt', name: 'TikTok', handle: `@${TT}`, href: `https://www.tiktok.com/@${TT}`, color: '#111111', height: 300, src: `https://www.tiktok.com/embed/@${TT}` },
  { id: 'yt', name: 'YouTube', handle: 'Biz Print', href: 'https://youtube.com/@BizPrin', color: '#FF0000', height: 300, src: `https://www.youtube-nocookie.com/embed/videoseries?list=${YT_UPLOADS}&rel=0` },
]

function Embed({ c, show }: { c: Card; show: boolean }) {
  const [loaded, setLoaded] = useState(false)
  return (
    <div className="flex flex-col overflow-hidden rounded-[22px] border border-gray-200 bg-white">
      <div className="flex items-center justify-between gap-3 px-4 py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="h-2.5 w-2.5 shrink-0 animate-pulse rounded-full" style={{ background: c.color }} />
          <span className="truncate text-[15px] font-semibold text-gray-900">{c.name}</span>
          <span className="truncate text-[13px] text-gray-500">{c.handle}</span>
        </div>
        <a href={c.href} target="_blank" rel="noopener noreferrer" className="shrink-0 rounded-full px-3.5 py-1.5 text-[13px] font-medium text-white" style={{ background: c.color }}>Дагах</a>
      </div>
      <div className="relative bg-gray-50" style={{ height: c.height }}>
        {!loaded && <div className="absolute inset-0 animate-pulse bg-gray-100" />}
        {show && (
          <iframe
            src={c.src}
            title={`BizPrint ${c.name}`}
            loading="lazy"
            onLoad={() => setLoaded(true)}
            className="absolute inset-0 h-full w-full border-0"
            allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
            allowFullScreen
          />
        )}
      </div>
    </div>
  )
}

export function SocialLive() {
  const ref = useRef<HTMLElement>(null)
  const [show, setShow] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || show) return
    if (!('IntersectionObserver' in window)) return setShow(true)
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setShow(true); io.disconnect() } }, { rootMargin: '400px' })
    io.observe(el)
    return () => io.disconnect()
  }, [show])

  return (
    <section ref={ref} aria-label="Манай сошиал хуудсууд" className="mx-auto max-w-[1240px] px-5 pb-12 pt-4 sm:px-8">
      <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[13px] font-medium uppercase tracking-[0.12em] text-[#0B57D0]">Шууд · сошиал</p>
          <h2 className="mt-1 text-[clamp(1.4rem,2.6vw,1.9rem)] font-semibold leading-tight tracking-[-0.02em] text-gray-900">Бидний сүүлийн ажлууд</h2>
        </div>
        <p className="max-w-md text-[15px] text-gray-600">Өдөр бүр хэвлэж буй ажлаа эндээс шууд хараарай. Дагаад, шинэ урамшууллаас түрүүлж мэдээрэй.</p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Embed c={CARDS[0]} show={show} />
        <Embed c={CARDS[1]} show={show} />
      </div>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <Embed c={CARDS[2]} show={show} />
        <Embed c={CARDS[3]} show={show} />
      </div>
    </section>
  )
}
