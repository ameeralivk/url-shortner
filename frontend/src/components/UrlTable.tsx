import { useState } from 'react'
import { useToast } from '../hooks/useToast'
import type { ShortUrl } from '../types/url.types'
import { formatDate } from '../utils/formatDate'

interface UrlTableProps {
  urls: ShortUrl[]
  onDelete: (url: ShortUrl) => void
}

export function UrlTable({ urls, onDelete }: UrlTableProps) {
  const { showToast } = useToast()
  const [copiedId, setCopiedId] = useState<string | null>(null)

  async function handleCopy(url: ShortUrl) {
    try {
      await navigator.clipboard.writeText(url.shortUrl)
      setCopiedId(url.id)
      showToast('Short URL copied to clipboard')
      setTimeout(() => setCopiedId(null), 2000)
    } catch {
      showToast('Could not copy the link', 'error')
    }
  }

  return (
    <div className="overflow-x-auto">
      <table className="min-w-full divide-y divide-slate-200">
        <thead>
          <tr>
            <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
              Original URL
            </th>
            <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
              Short URL
            </th>
            <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
              Clicks
            </th>
            <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
              Created
            </th>
            <th className="px-4 py-3" />
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {urls.map((url) => (
            <tr key={url.id}>
              <td className="max-w-xs truncate px-4 py-3 text-sm text-slate-700" title={url.originalUrl}>
                {url.originalUrl}
              </td>
              <td className="px-4 py-3 text-sm">
                <a
                  href={url.shortUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-indigo-600 hover:text-indigo-500"
                >
                  {url.shortUrl.replace(/^https?:\/\//, '')}
                </a>
              </td>
              <td className="px-4 py-3 text-sm text-slate-600">{url.clicks}</td>
              <td className="px-4 py-3 text-sm text-slate-600">{formatDate(url.createdAt)}</td>
              <td className="px-4 py-3 text-right text-sm">
                <div className="flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => handleCopy(url)}
                    className="font-medium text-slate-600 hover:text-slate-900"
                  >
                    {copiedId === url.id ? 'Copied!' : 'Copy'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(url)}
                    className="font-medium text-red-600 hover:text-red-500"
                  >
                    Delete
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
