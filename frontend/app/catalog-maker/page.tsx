import type { Metadata } from 'next'
import CatalogMakerLanding from './CatalogMakerLanding'

export const metadata: Metadata = {
  title: 'Каталог үүсгэгч — бүтээгдэхүүний каталогоо 5 минутад | BizPrint',
  description: 'Брэндийн өнгө, лого, бүтээгдэхүүний жагсаалтаа оруулахад каталог автоматаар бүтнэ. Вэб холбоос, QR, хэвлэлд бэлэн PDF — BizPrint хэвлэж хүргэнэ.',
  alternates: { canonical: 'https://bizprint.mn/catalog-maker' },
}

export default function Page() {
  return <CatalogMakerLanding />
}
