import type { MetadataRoute } from 'next'

const SITUS = process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/admin', '/api', '/akun', '/surat', '/presence'] }],
    sitemap: `${SITUS}/sitemap.xml`,
  }
}
