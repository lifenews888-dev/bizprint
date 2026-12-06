import type { Metadata } from 'next'
import ContributorForm from './ContributorForm'

export const metadata: Metadata = { title: 'Каталогт мэдээлэл оруулах | BizPrint', robots: { index: false, follow: false } }

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  return <ContributorForm token={token} />
}
