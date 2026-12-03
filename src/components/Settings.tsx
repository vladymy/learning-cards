import { useRef, useState } from 'react'
import { parseWords, stringifyWords } from '../lib/csv'
import {
  fetchGroupCsv,
  useCreateGroup,
  useCreateGroups,
  useDeleteGroup,
  useRenameGroup,
  type Group,
} from '../lib/useWords'

interface Props {
  groups: Group[]
  onCreated: (group: Group) => void
}

function GroupRow({ group, canDelete, onError }: { group: Group; canDelete: boolean; onError: (m: string | null) => void }) {
  const [name, setName] = useState(group.name)
  const rename = useRenameGroup()
  const remove = useDeleteGroup()

  const commitName = () => {
    const trimmed = name.trim()
    if (!trimmed) return setName(group.name)
    if (trimmed !== group.name) rename.mutate({ id: group.id, name: trimmed }, { onError: (e) => onError(e.message) })
  }

  const download = async () => {
    const url = URL.createObjectURL(new Blob([await fetchGroupCsv(group.id)], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `${group.name}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const del = () => {
    if (confirm(`Удалить группу «${group.name}» вместе со словами и статистикой?`))
      remove.mutate(group.id, { onError: (e) => onError(e.message) })
  }

  return (
    <div className="flex items-center gap-2 px-4 py-3">
      <input
        className="field"
        value={name}
        onChange={(e) => setName(e.target.value)}
        onBlur={commitName}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        maxLength={50}
      />
      <button className="btn" onClick={download}>Скачать</button>
      <button className="btn disabled:opacity-40" onClick={del} disabled={!canDelete} title={canDelete ? '' : 'Нельзя удалить последнюю группу'}>
        Удалить
      </button>
    </div>
  )
}

export default function Settings({ groups, onCreated }: Props) {
  const [newName, setNewName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const [info, setInfo] = useState<string | null>(null)
  const create = useCreateGroup()
  const createMany = useCreateGroups()

  const createGroup = (name: string, csv?: string) =>
    create.mutate(
      { name, csv },
      {
        onSuccess: (group) => {
          setError(null)
          setInfo(null)
          setNewName('')
          onCreated(group)
        },
        onError: (e) => setError(e.message),
      },
    )

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (newName.trim()) createGroup(newName.trim())
  }

  // Каждый файл становится отдельной группой; несколько файлов отправляются одним запросом.
  const upload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? [])
    e.target.value = ''
    if (files.length === 0) return
    files.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))

    const groups: { name: string; csv: string }[] = []
    const skipped: string[] = []
    for (const file of files) {
      const words = parseWords(await file.text())
      if (words.length === 0) skipped.push(file.name)
      else groups.push({ name: file.name.replace(/\.csv$/i, '').slice(0, 50) || 'Новая группа', csv: stringifyWords(words) })
    }

    const skippedNote = skipped.length ? `, пропущено без слов: ${skipped.join(', ')}` : ''
    if (groups.length === 0) return setError(`В файлах нет слов. Ожидается формат: word,translation${skippedNote}`)
    createMany.mutate(groups, {
      onSuccess: (created) => {
        setError(null)
        setInfo(`Создано групп: ${created.length}${skippedNote}`)
        onCreated(created[0])
      },
      onError: (e) => setError(e.message),
    })
  }

  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Новая группа слов</h2>
        <form onSubmit={submit} className="glass flex gap-2 p-3">
          <input className="field" placeholder="Название" value={newName} maxLength={50} onChange={(e) => setNewName(e.target.value)} />
          <button className="btn-primary whitespace-nowrap">Создать пустую</button>
          <button type="button" className="btn whitespace-nowrap" onClick={() => fileRef.current?.click()}>
            Загрузить CSV
          </button>
          <input ref={fileRef} type="file" accept=".csv,text/csv" multiple hidden onChange={upload} />
        </form>
        <p className="text-sm text-muted">Каждый загруженный файл станет отдельной группой с названием по имени файла (можно выбрать сразу несколько). Формат: word,translation.</p>
      </section>

      {error && <p className="text-rose-500">{error}</p>}
      {createMany.isPending && <p className="text-muted">Загрузка групп…</p>}
      {info && <p className="text-emerald-600 dark:text-emerald-400">{info}</p>}

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Мои группы</h2>
        <div className="glass divide-y divide-line overflow-hidden">
          {groups.map((g) => (
            <GroupRow key={g.id} group={g} canDelete={groups.length > 1} onError={setError} />
          ))}
        </div>
      </section>
    </div>
  )
}
