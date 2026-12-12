import { zodResolver } from '@hookform/resolvers/zod'
import { useCallback, useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Button } from '../components/Button'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { EmptyState } from '../components/EmptyState'
import { FormInput } from '../components/FormInput'
import { Pagination } from '../components/Pagination'
import { Spinner } from '../components/Spinner'
import { UrlTable } from '../components/UrlTable'
import { useToast } from '../hooks/useToast'
import { ApiError } from '../services/api'
import { urlService } from '../services/url.service'
import type { ShortUrl } from '../types/url.types'
import { createUrlSchema, type CreateUrlFormValues } from '../utils/validation'

const PAGE_SIZE = 10

export function DashboardPage() {
  const { showToast } = useToast()
  const [urls, setUrls] = useState<ShortUrl[] | null>(null)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [isListLoading, setIsListLoading] = useState(true)
  const [listError, setListError] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<ShortUrl | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateUrlFormValues>({ resolver: zodResolver(createUrlSchema) })

  const fetchUrls = useCallback(async (targetPage: number) => {
    setIsListLoading(true)
    setListError(null)
    try {
      const result = await urlService.list(targetPage, PAGE_SIZE)
      setUrls(result.items)
      setPage(result.page)
      setTotalPages(Math.max(result.totalPages, 1))
    } catch (error) {
      setListError(error instanceof ApiError ? error.message : 'Failed to load your URLs')
    } finally {
      setIsListLoading(false)
    }
  }, [])

  useEffect(() => {
    // Fetching from the API on mount is exactly what effects are for; the
    // state updates happen asynchronously once the request resolves.
    // eslint-disable-next-line react/set-state-in-effect
    void fetchUrls(1)
  }, [fetchUrls])

  async function onCreate(values: CreateUrlFormValues) {
    try {
      await urlService.create(values.originalUrl)
      showToast('URL shortened successfully')
      reset()
      await fetchUrls(1)
    } catch (error) {
      showToast(error instanceof ApiError ? error.message : 'Failed to shorten URL', 'error')
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return
    setIsDeleting(true)
    try {
      await urlService.remove(deleteTarget.id)
      showToast('URL deleted successfully')
      setDeleteTarget(null)
      await fetchUrls(urls && urls.length === 1 && page > 1 ? page - 1 : page)
    } catch (error) {
      showToast(error instanceof ApiError ? error.message : 'Failed to delete URL', 'error')
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-lg bg-white p-6 shadow-sm ring-1 ring-slate-200">
        <h2 className="text-base font-semibold text-slate-900">Shorten a new URL</h2>
        <form className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-start" onSubmit={handleSubmit(onCreate)}>
          <div className="flex-1">
            <FormInput
              label="Original URL"
              placeholder="https://example.com/a-very-long-link"
              error={errors.originalUrl?.message}
              {...register('originalUrl')}
            />
          </div>
          <Button type="submit" isLoading={isSubmitting} className="sm:mt-6">
            Shorten
          </Button>
        </form>
      </div>

      <div className="rounded-lg bg-white shadow-sm ring-1 ring-slate-200">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900">Your URLs</h2>
        </div>

        {isListLoading && (
          <div className="flex justify-center py-16">
            <Spinner className="h-6 w-6 text-indigo-600" />
          </div>
        )}

        {!isListLoading && listError && (
          <div className="px-6 py-10 text-center text-sm text-red-600">{listError}</div>
        )}

        {!isListLoading && !listError && urls && urls.length === 0 && (
          <div className="px-6 py-6">
            <EmptyState
              title="No shortened URLs yet"
              description="Create your first short link using the form above."
            />
          </div>
        )}

        {!isListLoading && !listError && urls && urls.length > 0 && (
          <>
            <UrlTable urls={urls} onDelete={setDeleteTarget} />
            <Pagination page={page} totalPages={totalPages} onPageChange={fetchUrls} />
          </>
        )}
      </div>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete this short URL?"
        description="This action cannot be undone. The short link will stop working immediately."
        isLoading={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}
