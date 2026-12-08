import HomeBlue from '@/components/site/HomeBlue'
import { HOME_FAQ as FAQ } from '@/components/site/home-faq'

// Байгууллагын schema-г app/layout.tsx (Organization + PrintShop) нэг газраас өгнө — давхардуулахгүй.

const faqSchema = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: FAQ.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
}

export default function HomePage() {
  return (
    <>
      <HomeBlue />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />
    </>
  )
}
