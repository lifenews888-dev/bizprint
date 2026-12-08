import type { Metadata } from 'next'
import { TplEditorClient } from '../../ClientOnly'

export const metadata: Metadata = {
  title: 'Загвар засах — мэдээллээ бичээд хэвлүүл | BizPrint',
  robots: { index: false },
}

export default async function Page({ params }: { params: Promise<{ cat: string; code: string }> }) {
  const { cat, code } = await params
  return <TplEditorClient cat={cat} code={code} />
}
