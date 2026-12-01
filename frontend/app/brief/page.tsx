import type { Metadata } from 'next'
import { Suspense } from 'react'
import BriefView from './BriefView'

export const metadata: Metadata = {
  title: 'Эх бэлтгэл үнэгүй — захиалга өгөх | BizPrint',
  description: 'Хэвлэлийн эх бэлтгэлийг үнэгүй хийж өгнө. Хэдэн энгийн асуултад хариулаад, байгаа зургаа хавсаргаарай — дизайнер 24 цагт холбогдоно.',
  alternates: { canonical: 'https://bizprint.mn/brief' },
}

export default function BriefPage() {
  return (
    <Suspense>
      <BriefView />
    </Suspense>
  )
}
