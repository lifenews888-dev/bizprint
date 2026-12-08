import type { Metadata } from 'next'
import { Suspense } from 'react'
import { TplGalleryClient } from './ClientOnly'

export const metadata: Metadata = {
  title: 'Флаер, брошур, албан бланк — бэлэн загвараар өөрөө бэлд | BizPrint',
  description: 'Флаер, гурван нугалаа брошур, албан бланк, урилга, шошго, баннерын мянга гаруй бэлэн загвар. Мэдээллээ бичээд хэвлэлд бэлэн файлаа шууд захиална.',
  alternates: { canonical: 'https://bizprint.mn/zagvar' },
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <TplGalleryClient />
    </Suspense>
  )
}
