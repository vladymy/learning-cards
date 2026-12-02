import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, sendJson } from './api'
import { parseWords, stringifyWords, type Word } from './csv'
import type { Progress } from './progress'

const WORDS = ['words']
const PROGRESS = ['progress']

export function useWords() {
  return useQuery({
    queryKey: WORDS,
    queryFn: async () => parseWords(await (await api('/words')).text()),
    staleTime: Infinity,
  })
}

export function useSaveWords() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (words: Word[]) =>
      api('/words', { method: 'PUT', headers: { 'content-type': 'text/csv' }, body: stringifyWords(words) }),
    // обновляем UI сразу, не дожидаясь ответа сервера
    onMutate: (words) => qc.setQueryData(WORDS, words),
  })
}

export function useProgress() {
  return useQuery({
    queryKey: PROGRESS,
    queryFn: async () => (await (await api('/progress')).json()) as Progress,
    staleTime: Infinity,
  })
}

export function useSaveProgress() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (progress: Progress) => api('/progress', sendJson('PUT', progress)),
    onMutate: (progress) => qc.setQueryData(PROGRESS, progress),
  })
}
