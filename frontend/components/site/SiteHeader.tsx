'use client'

import SiteNav from './SiteNav'

/** Дотоод хуудсуудын дээд хэсэг: хөвөгч цагаан цэс, scroll хийхэд дээрээ үлдэнэ */
export default function SiteHeader() {
  return (
    <div className="sticky top-0 z-[900] pb-2">
      <SiteNav />
    </div>
  )
}
