import { redirect } from 'next/navigation'

// Үйлчлүүлэгчийн нүүр — «Миний захиалга» (DESIGN.md)
export default function CustomerHome() {
  redirect('/dashboard/customer/orders')
}
