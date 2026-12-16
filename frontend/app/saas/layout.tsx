import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Бизнес багц — дижитал нэрийн хуудас, цахим урилга, QR | BizPrint',
  description: 'BizPrint бизнес багц: дижитал нэрийн хуудас (QR), цахим урилга, QR код. Сарын болон жилийн эрх, QPay, картаар төлнө. Хэвлэлийн захиалга, дизайн editor үнэгүй.',
  alternates: { canonical: '/saas' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
