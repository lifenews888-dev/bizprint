import type { Metadata } from 'next'
import { Suspense } from 'react'
import BriefView from './BriefView'

export const metadata: Metadata = {
  title: 'Дизайны санаагаа илгээх | BizPrint',
  description: 'Таалагдсан стилээ сонгоод, өнгө, текст, жишээ зургаа хавсаргаарай — манай дизайнер 24 цагт холбогдож чиглэлээ тохирно. 2 минут.',
  alternates: { canonical: 'https://bizprint.mn/brief' },
}

export default function BriefPage() {
  return (
    <Suspense>
      <BriefView />
    </Suspense>
  )
}
