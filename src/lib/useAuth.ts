import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { api, ApiError, sendJson } from './api'

const ME = ['me']

// Данные предыдущего пользователя не должны остаться в кэше.
// qc.clear() здесь нельзя: он отцепляет запрос ['me'] от useMe, и интерфейс не узнаёт о входе.
function clearUserData(qc: QueryClient) {
  qc.removeQueries({ predicate: (q) => q.queryKey[0] !== ME[0] })
}

// null — пользователь не вошёл
export function useMe() {
  return useQuery({
    queryKey: ME,
    queryFn: async () => {
      try {
        return (await (await api('/me')).json()) as { username: string }
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) return null
        throw e
      }
    },
    staleTime: Infinity,
  })
}

export function useAuth(mode: 'login' | 'register') {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (c: { username: string; password: string }) =>
      (await (await api(`/${mode}`, sendJson('POST', c))).json()) as { username: string },
    onSuccess: (me) => {
      clearUserData(qc)
      qc.setQueryData(ME, me)
    },
  })
}

export function useLogout() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => api('/logout', { method: 'POST' }),
    onSuccess: () => {
      clearUserData(qc)
      qc.setQueryData(ME, null)
    },
  })
}
