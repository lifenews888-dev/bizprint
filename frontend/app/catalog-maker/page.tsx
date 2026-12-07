import type { Metadata } from 'next'
import CatalogMakerLanding from './CatalogMakerLanding'

export const metadata: Metadata = {
  title: 'Хэвлэл бүтээгч — каталог, ойн ном, ураг удмын ном, сэтгүүл | BizPrint',
  description: 'Бүтээгдэхүүний каталог, ойн ном, ураг удмын ном, хамтын ном, сэтгүүлээ өөрөө бүтээ: материал цуглуулах холбоос, автомат хуудаслалт, вэб хувилбар, хэвлэлд бэлэн PDF — BizPrint хэвлэж хүргэнэ.',
  alternates: { canonical: 'https://bizprint.mn/catalog-maker' },
}

export default function Page() {
  return <CatalogMakerLanding />
}
