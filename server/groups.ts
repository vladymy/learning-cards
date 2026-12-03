import { randomBytes } from 'node:crypto'
import { SEED_WORDS } from './seed.js'
import { storage } from './storage.js'

// Группа слов — отдельный CSV со своей статистикой:
//   users/<имя>/groups.json                  — список групп
//   users/<имя>/groups/<id>/words.csv
//   users/<имя>/groups/<id>/progress.json
export interface Group {
  id: string
  name: string
}

export const GROUP_ID_RE = /^[a-z0-9]{1,16}$/
export const MAX_GROUPS = 50

const indexPath = (u: string) => `users/${u}/groups.json`
export const wordsPath = (u: string, id: string) => `users/${u}/groups/${id}/words.csv`
export const progressPath = (u: string, id: string) => `users/${u}/groups/${id}/progress.json`

// Если групп ещё нет, создаём «Основной»: переносим старые words.csv/progress.json или берём стартовый набор.
export async function listGroups(u: string): Promise<Group[]> {
  const raw = await storage.read(indexPath(u))
  if (raw) return JSON.parse(raw) as Group[]
  const groups: Group[] = [{ id: 'main', name: 'Основной' }]
  await storage.write(wordsPath(u, 'main'), (await storage.read(`users/${u}/words.csv`)) ?? SEED_WORDS)
  await storage.write(progressPath(u, 'main'), (await storage.read(`users/${u}/progress.json`)) ?? '{}')
  await storage.write(indexPath(u), JSON.stringify(groups))
  return groups
}

const saveGroups = (u: string, groups: Group[]) => storage.write(indexPath(u), JSON.stringify(groups))

export async function createGroup(u: string, name: string, csv: string): Promise<Group> {
  const groups = await listGroups(u)
  const group = { id: randomBytes(4).toString('hex'), name }
  await storage.write(wordsPath(u, group.id), csv)
  await storage.write(progressPath(u, group.id), '{}')
  await saveGroups(u, [...groups, group])
  return group
}

export async function renameGroup(u: string, id: string, name: string): Promise<Group | null> {
  const groups = await listGroups(u)
  const group = groups.find((g) => g.id === id)
  if (!group) return null
  group.name = name
  await saveGroups(u, groups)
  return group
}

export async function deleteGroup(u: string, id: string): Promise<void> {
  const groups = await listGroups(u)
  await saveGroups(u, groups.filter((g) => g.id !== id))
  await storage.remove(wordsPath(u, id))
  await storage.remove(progressPath(u, id))
}
