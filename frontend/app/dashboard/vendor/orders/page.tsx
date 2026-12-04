import { redirect } from 'next/navigation'

// Ажлын урсгал «Ажлууд» самбарт нэгдсэн
export default function VendorOrdersRedirect() {
  redirect('/dashboard/vendor')
}
