import SupplierApp from './SupplierApp'

export const metadata = { title: 'Нийлүүлэгчийн самбар — BizPrint', robots: { index: false } }

export default function SupplierPage() {
  return <SupplierApp tab="requests" />
}
