import type { Metadata } from 'next'
import ProducerApply from './ProducerApply'

export const metadata: Metadata = {
  title: 'Үйлдвэрлэгч болох — BizPrint',
  description: 'Гэртээ, жижиг цехдээ эсвэл үйлдвэртээ хэвлэдэг үү? BizPrint-д бүртгүүлээд бараагаа өрж, нэгдсэн маркетинг, захиалга, 3 секундын үнийн санал, хиймэл оюунт дизайнераар ажиллаарай.',
  alternates: { canonical: 'https://bizprint.mn/partner/producer' },
}

export default function Page() {
  return <ProducerApply />
}
