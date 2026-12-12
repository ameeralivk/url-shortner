import { api, unwrap } from './api'
import type { PaginatedUrls, ShortUrl } from '../types/url.types'

export const urlService = {
  create(originalUrl: string): Promise<ShortUrl> {
    return unwrap(api.post('/urls', { originalUrl }))
  },

  list(page: number, limit: number): Promise<PaginatedUrls> {
    return unwrap(api.get('/urls', { params: { page, limit } }))
  },

  remove(id: string): Promise<null> {
    return unwrap(api.delete(`/urls/${id}`))
  },
}
