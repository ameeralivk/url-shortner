export interface ShortUrl {
  id: string
  originalUrl: string
  shortCode: string
  shortUrl: string
  clicks: number
  createdAt: string
}

export interface PaginatedUrls {
  items: ShortUrl[]
  total: number
  page: number
  limit: number
  totalPages: number
}
