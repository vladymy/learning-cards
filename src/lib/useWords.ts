import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, sendJson } from './api'
import { parseWords, stringifyWords, type Word } from './csv'
import type { Progress } from './progress'

export interface Group {
  id: string
  name: string
}

const GROUPS = ['groups']
const wordsKey = (groupId: string) => ['words', groupId]
const progressKey = (groupId: string) => ['progress', groupId]

export function useGroups() {
  return useQuery({
    queryKey: GROUPS,
    queryFn: async () => (await (await api('/groups')).json()) as Group[],
    staleTime: Infinity,
  })
}

export function useCreateGroup() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { name: string; csv?: string }) =>
      (await (await api('/groups', sendJson('POST', input))).json()) as Group,
    onSuccess: (group) => qc.setQueryData<Group[]>(GROUPS, (prev = []) => [...prev, group]),
  })
}

export function useCreateGroups() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (groups: { name: string; csv: string }[]) =>
      (await (await api('/groups/batch', sendJson('POST', { groups }))).json()) as Group[],
    onSuccess: (created) => qc.setQueryData<Group[]>(GROUPS, (prev = []) => [...prev, ...created]),
  })
}

export function useRenameGroup() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, name }: { id: string; name: string }) =>
      (await (await api(`/groups/${id}`, sendJson('PUT', { name }))).json()) as Group,
    onSuccess: (group) =>
      qc.setQueryData<Group[]>(GROUPS, (prev = []) => prev.map((g) => (g.id === group.id ? group : g))),
  })
}

export function useDeleteGroup() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api(`/groups/${id}`, { method: 'DELETE' }),
    onSuccess: (_, id) => {
      qc.setQueryData<Group[]>(GROUPS, (prev = []) => prev.filter((g) => g.id !== id))
      qc.removeQueries({ queryKey: wordsKey(id) })
      qc.removeQueries({ queryKey: progressKey(id) })
    },
  })
}

export async function fetchGroupCsv(groupId: string): Promise<string> {
  return (await api(`/groups/${groupId}/words`)).text()
}

export function useWords(groupId: string | undefined) {
  return useQuery({
    queryKey: wordsKey(groupId ?? ''),
    queryFn: async () => parseWords(await fetchGroupCsv(groupId!)),
    enabled: !!groupId,
    staleTime: Infinity,
  })
}

export function useSaveWords(groupId: string | undefined) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (words: Word[]) =>
      api(`/groups/${groupId}/words`, {
        method: 'PUT',
        headers: { 'content-type': 'text/csv' },
        body: stringifyWords(words),
      }),
    // обновляем UI сразу, не дожидаясь ответа сервера
    onMutate: (words) => qc.setQueryData(wordsKey(groupId!), words),
  })
}

export function useProgress(groupId: string | undefined) {
  return useQuery({
    queryKey: progressKey(groupId ?? ''),
    queryFn: async () => (await (await api(`/groups/${groupId}/progress`)).json()) as Progress,
    enabled: !!groupId,
    staleTime: Infinity,
  })
}

export function useSaveProgress(groupId: string | undefined) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (progress: Progress) => api(`/groups/${groupId}/progress`, sendJson('PUT', progress)),
    onMutate: (progress) => qc.setQueryData(progressKey(groupId!), progress),
  })
}
