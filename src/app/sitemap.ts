import type { MetadataRoute } from 'next'

const SITUS = process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000'

export default function sitemap(): MetadataRoute.Sitemap {
  const kini = new Date()
  return [
    { url: `${SITUS}/`, lastModified: kini, changeFrequency: 'weekly', priority: 1 },
    { url: `${SITUS}/showroom`, lastModified: kini, changeFrequency: 'weekly', priority: 0.9 },
  ]
}
