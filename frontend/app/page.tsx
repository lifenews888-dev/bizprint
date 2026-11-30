import HomeBlue from '@/components/site/HomeBlue'
import { HOME_FAQ as FAQ } from '@/components/site/home-faq'

const orgSchema = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: 'BizPrint',
  url: 'https://bizprint.mn',
  telephone: '+976-7200-0444',
  email: 'info@bizprint.mn',
  address: {
    '@type': 'PostalAddress',
    streetAddress: 'Лааганы гудамж, Логос Төв 7 давхар, 701 тоот',
    addressLocality: 'Улаанбаатар',
    addressCountry: 'MN',
  },
}

const faqSchema = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: FAQ.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
}

export default function HomePage() {
  return (
    <>
      <HomeBlue />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(orgSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />
    </>
  )
}
