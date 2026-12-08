import type { Metadata } from 'next'
import BaraaMaterial from './BaraaMaterial'

export const metadata: Metadata = {
  title: 'Бараа материал захиалгаар — стенд, тугны иш, баннер, бэх, тоног төхөөрөмж | BizPrint',
  description: 'Хэвлэл, хаяг рекламын бараа материалыг үйлдвэрээс захиалгаар нийлүүлнэ: роллап, тугны иш, усан суурь, баннерын даавуу, наалт, хавтан, бэх, принтер. Улаанбаатарт хүргэнэ.',
  alternates: { canonical: 'https://bizprint.mn/baraa-material' },
}

export default function Page() {
  return <BaraaMaterial />
}
