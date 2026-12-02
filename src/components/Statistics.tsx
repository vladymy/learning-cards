import { useState } from 'react'
import type { Word } from '../lib/csv'
import Pagination, { paginate } from './Pagination'
import { MAX_LEVEL, masteryPercent, type Progress } from '../lib/progress'

type Filter = 'all' | 'learned' | 'unlearned'

interface Props {
  words: Word[]
  progress: Progress
}

function Tile({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="glass p-5">
      <div className="text-xs uppercase tracking-[0.15em] text-muted">{label}</div>
      <div className="mt-1 text-3xl font-semibold text-fg">{value}</div>
    </div>
  )
}

export default function Statistics({ words, progress }: Props) {
  const [page, setPage] = useState(0)
  const [filter, setFilter] = useState<Filter>('all')
  const [query, setQuery] = useState('')
  if (words.length === 0) return <p className="text-center text-muted">Список слов пуст.</p>

  const total = Math.round(words.reduce((sum, w) => sum + masteryPercent(progress[w.id]), 0) / words.length)
  const isLearned = (w: Word) => (progress[w.id]?.level ?? 0) >= MAX_LEVEL
  const learned = words.filter(isLearned).length
  const q = query.trim().toLowerCase()
  const filtered = words.filter(
    (w) =>
      (filter === 'all' || isLearned(w) === (filter === 'learned')) &&
      (!q || w.word.toLowerCase().includes(q) || w.translation.toLowerCase().includes(q)),
  )
  const { visible } = paginate(filtered, page)

  const FILTERS: { id: Filter; label: string; count: number }[] = [
    { id: 'all', label: 'Все', count: words.length },
    { id: 'learned', label: 'Изучено', count: learned },
    { id: 'unlearned', label: 'Не изучено', count: words.length - learned },
  ]

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-3 gap-3">
        <Tile label="Прогресс" value={`${total}%`} />
        <Tile label="Изучено" value={`${learned} / ${words.length}`} />
        <Tile label="Всего слов" value={words.length} />
      </div>

      <input
        className="field"
        type="search"
        placeholder="Поиск по словам и переводам"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value)
          setPage(0)
        }}
      />

      <div className="glass flex w-fit gap-1 rounded-full p-1">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            onClick={() => {
              setFilter(f.id)
              setPage(0)
            }}
            className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
              filter === f.id
                ? 'bg-gradient-to-r from-indigo-500 to-violet-500 text-white shadow-lg shadow-indigo-500/30'
                : 'text-muted hover:text-fg'
            }`}
          >
            {f.label} {f.count}
          </button>
        ))}
      </div>

      <div className="glass divide-y divide-line overflow-hidden">
        {visible.map((w) => {
          const p = progress[w.id]
          const percent = masteryPercent(p)
          return (
            <div key={w.id} className="flex items-center gap-4 px-5 py-3.5">
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium text-fg">{w.word}</div>
                <div className="truncate text-sm text-muted">{w.translation}</div>
              </div>
              <div className="text-xs text-muted tabular-nums">
                <span className="text-emerald-600 dark:text-emerald-400">{p?.correct ?? 0}</span> / <span className="text-rose-500">{p?.wrong ?? 0}</span>
              </div>
              <div className="flex w-40 items-center gap-3">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
                  <div className="h-full rounded-full bg-gradient-to-r from-indigo-400 to-violet-400 transition-all" style={{ width: `${percent}%` }} />
                </div>
                <span className="w-9 text-right text-sm text-fg/80 tabular-nums">{percent}%</span>
              </div>
            </div>
          )
        })}
      </div>

      {filtered.length === 0 && <p className="text-center text-muted">Ничего не найдено.</p>}

      <Pagination total={filtered.length} page={page} onPage={setPage} />
    </div>
  )
}
