import { useEffect, useRef, useState } from 'react'
import { parseWords, stringifyWords, type Word } from '../lib/csv'
import Pagination, { paginate } from './Pagination'

interface Props {
  words: Word[]
  onSave: (words: Word[]) => void
  onRename: (from: string, to: string) => void
}

const TOAST_MS = 4000

const sameWord = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()

export default function WordsEditor({ words, onSave, onRename }: Props) {
  const [newWord, setNewWord] = useState('')
  const [newTranslation, setNewTranslation] = useState('')
  const [editing, setEditing] = useState<string | null>(null)
  const [draft, setDraft] = useState({ word: '', translation: '' })
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(0)
  const [duplicate, setDuplicate] = useState<Word | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  // уведомление и подсветка дубля исчезают сами
  useEffect(() => {
    if (!duplicate) return
    const t = setTimeout(() => setDuplicate(null), TOAST_MS)
    return () => clearTimeout(t)
  }, [duplicate])

  const q = query.trim().toLowerCase()
  const filtered = q
    ? words.filter((w) => w.word.toLowerCase().includes(q) || w.translation.toLowerCase().includes(q))
    : words
  const { visible } = paginate(filtered, page)

  const search = (value: string) => {
    setQuery(value)
    setPage(0)
  }

  // Слово уже есть: не добавляем, показываем уведомление и находим его в списке через поиск.
  const showDuplicate = (existing: Word) => {
    setDuplicate(existing)
    search(existing.word)
    setError(null)
  }

  const add = (e: React.FormEvent) => {
    e.preventDefault()
    const word = newWord.trim()
    const translation = newTranslation.trim()
    if (!word || !translation) return
    const existing = words.find((w) => sameWord(w.word, word))
    if (existing) return showDuplicate(existing)
    onSave([...words, { id: word, word, translation }])
    setNewWord('')
    setNewTranslation('')
    setError(null)
  }

  const startEdit = (w: Word) => {
    setEditing(w.id)
    setDraft({ word: w.word, translation: w.translation })
    setError(null)
  }

  const commitEdit = (id: string) => {
    const word = draft.word.trim()
    const translation = draft.translation.trim()
    if (!word || !translation) return setError('Слово и перевод не могут быть пустыми')
    const existing = words.find((w) => w.id !== id && sameWord(w.word, word))
    if (existing) return showDuplicate(existing)
    onSave(words.map((w) => (w.id === id ? { id: word, word, translation } : w)))
    onRename(id, word)
    setEditing(null)
    setError(null)
  }

  const remove = (w: Word) => {
    if (confirm(`Удалить «${w.word}»?`)) onSave(words.filter((x) => x.id !== w.id))
  }

  const download = () => {
    const url = URL.createObjectURL(new Blob([stringifyWords(words)], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'words.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  const upload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const imported = parseWords(await file.text())
    if (imported.length === 0) return setError('В файле нет слов. Ожидается формат: word,translation')
    if (!confirm(`Заменить текущий список (${words.length}) словами из файла (${imported.length})?`)) return
    onSave(imported)
    search('')
    setError(null)
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <button className="btn" onClick={download}>Скачать CSV</button>
        <button className="btn" onClick={() => fileRef.current?.click()}>Загрузить CSV</button>
        <input ref={fileRef} type="file" accept=".csv,text/csv" hidden onChange={upload} />
      </div>

      <form onSubmit={add} className="glass flex gap-2 p-3">
        <input className="field" placeholder="Слово" value={newWord} onChange={(e) => setNewWord(e.target.value)} />
        <input className="field" placeholder="Перевод" value={newTranslation} onChange={(e) => setNewTranslation(e.target.value)} />
        <button className="btn-primary whitespace-nowrap">Добавить</button>
      </form>

      <input
        className="field"
        type="search"
        placeholder="Поиск по словам и переводам"
        value={query}
        onChange={(e) => search(e.target.value)}
      />

      {error && <p className="text-rose-500">{error}</p>}

      <table className="glass w-full overflow-hidden text-left text-sm">
        <tbody>
          {visible.map((w) => (
            <tr
              key={w.id}
              className={`border-t border-line first:border-t-0 ${duplicate?.id === w.id ? 'bg-amber-400/20' : ''}`}
            >
              {editing === w.id ? (
                <>
                  <td className="px-3 py-2"><input className="field" value={draft.word} onChange={(e) => setDraft({ ...draft, word: e.target.value })} /></td>
                  <td className="px-3 py-2"><input className="field" value={draft.translation} onChange={(e) => setDraft({ ...draft, translation: e.target.value })} /></td>
                  <td className="space-x-2 px-3 py-2 text-right whitespace-nowrap">
                    <button className="btn" onClick={() => commitEdit(w.id)}>Сохранить</button>
                    <button className="btn" onClick={() => setEditing(null)}>Отмена</button>
                  </td>
                </>
              ) : (
                <>
                  <td className="px-4 py-3 font-medium text-fg">{w.word}</td>
                  <td className="px-4 py-3 text-muted">{w.translation}</td>
                  <td className="space-x-2 px-3 py-2 text-right whitespace-nowrap">
                    <button className="btn" onClick={() => startEdit(w)}>Правка</button>
                    <button className="btn" onClick={() => remove(w)}>Удалить</button>
                  </td>
                </>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {filtered.length === 0 && (
        <p className="text-center text-muted">{words.length === 0 ? 'Список пуст.' : 'Ничего не найдено.'}</p>
      )}

      <Pagination total={filtered.length} page={page} onPage={setPage} />

      {duplicate && (
        <div
          role="status"
          className="glass fixed bottom-6 left-1/2 z-10 -translate-x-1/2 border-amber-400/40 bg-amber-100 px-5 py-3 text-sm text-amber-900 shadow-xl dark:bg-amber-950/80 dark:text-amber-100"
        >
          Слово «{duplicate.word}» уже есть в списке: {duplicate.translation}
        </div>
      )}
    </div>
  )
}
