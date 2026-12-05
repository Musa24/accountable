import { QueryClient } from '@tanstack/react-query'
import { isServerDown } from './api/client.ts'

/** Queries retry 3 times with backoff when the server can't be reached; mutations don't retry. */
export function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: (failures, error) => isServerDown(error) && failures < 3,
        retryDelay: (attempt) => Math.min(500 * 2 ** attempt, 3000),
        refetchOnWindowFocus: false,
      },
      mutations: { retry: false },
    },
  })
}
