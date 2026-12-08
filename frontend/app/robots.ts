import type { MetadataRoute } from 'next'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/admin/', '/dashboard/', '/mobile/', '/api/', '/checkout', '/cart', '/orders/', '/login', '/register', '/forgot-password', '/reset-password'],
      },
    ],
    sitemap: 'https://bizprint.mn/sitemap.xml',
  }
}
