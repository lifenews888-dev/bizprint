import type { Metadata } from 'next'
import CatalogDownload from '@/components/site/CatalogDownload'

export const metadata: Metadata = {
  title: 'Бүтээгдэхүүний каталог, үнийн санал татах | BizPrint',
  description: 'BizPrint-ийн бүх бүтээгдэхүүний хамгийн сүүлийн үнэ, зурагтай PDF каталог эсвэл сонирхсон бараагаараа үнийн санал татаарай.',
  alternates: { canonical: 'https://bizprint.mn/catalog-download' },
}

export default function Page() {
  return <CatalogDownload />
}
