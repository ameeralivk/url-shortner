import axios, { type AxiosError } from 'axios'
import type { ApiErrorResponse, ApiSuccessResponse } from '../types/api.types'

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  withCredentials: true,
})

export class ApiError extends Error {
  statusCode: number

  constructor(message: string, statusCode: number) {
    super(message)
    this.name = 'ApiError'
    this.statusCode = statusCode
  }
}

api.interceptors.response.use(
  (response) => response,
  (error: AxiosError<ApiErrorResponse>) => {
    const statusCode = error.response?.status ?? 0
    const message =
      error.response?.data?.message ?? error.message ?? 'An unexpected error occurred'
    return Promise.reject(new ApiError(message, statusCode))
  },
)

export async function unwrap<T>(promise: Promise<{ data: ApiSuccessResponse<T> }>): Promise<T> {
  const response = await promise
  return response.data.data
}
