import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Нэрийн хуудас бүтээх — бэлэн загвар, өөрийн дизайн | BizPrint',
  description: 'Загвараа сонгоод нэр, утас, логогоо оруулахад хэвлэлд бэлэн файл автоматаар гарна. Өөрийн дэвсгэр, бэлэн дизайнаа оруулах эсвэл 389 загвараас дизайнераар хийлгэх боломжтой.',
  alternates: { canonical: 'https://bizprint.mn/business-cards' },
  openGraph: {
    title: 'Нэрийн хуудасны 389 бэлэн загвар',
    description: 'Загвараа сонгох, мэдээллээ бөглөх, логогоо оруулах — эх бэлтгэлийг BizPrint хийнэ.',
    url: '/business-cards',
    type: 'website',
    images: ['/bizcard/BP-NC-001.webp'],
  },
}

export default function BusinessCardsLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
