'use client'

import useSWR from 'swr'
import { fetcher, type User } from './api'

export function useSession() {
  const { data, isLoading, mutate } = useSWR<{ data: User | null }>('/api/auth/me', fetcher)
  return { user: data?.data ?? null, isLoading, mutate }
}
