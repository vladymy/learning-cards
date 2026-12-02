import { useState } from 'react'
import type { Word } from '../lib/csv'
import { MAX_LEVEL, recordAnswer, type Progress } from '../lib/progress'

interface Props {
  words: Word[]
  progress: Progress
  onAnswer: (id: string, known: boolean) => void
}

// Случайное слово с весом (MAX_LEVEL + 1 − level)²: неизученное слово выпадает в 36 раз чаще полностью изученного.
function pickNext(words: Word[], progress: Progress, excludeId?: string): Word {
  const pool = words.length > 1 ? words.filter((w) => w.id !== excludeId) : words
  const weights = pool.map((w) => (MAX_LEVEL + 1 - (progress[w.id]?.level ?? 0)) ** 2)
  let r = Math.random() * weights.reduce((a, b) => a + b, 0)
  for (let i = 0; i < pool.length; i++) {
    r -= weights[i]
    if (r < 0) return pool[i]
  }
  return pool[pool.length - 1]
}

export default function Training({ words, progress, onAnswer }: Props) {
  const [current, setCurrent] = useState(() => (words.length ? pickNext(words, progress) : null))
  const [flipped, setFlipped] = useState(false)

  if (!current) return <p className="text-center text-muted">Список слов пуст. Добавьте слова на вкладке «Слова».</p>

  const toggle = () => setFlipped((f) => !f)

  const answer = (known: boolean) => {
    onAnswer(current.id, known)
    setFlipped(false)
    // progress в пропсах ещё старый — учитываем только что данный ответ
    setCurrent(pickNext(words, recordAnswer(progress, current.id, known), current.id))
  }

  const face =
    'absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-3xl p-6 text-center backface-hidden'
  const level = progress[current.id]?.level ?? 0

  return (
    <div className="flex flex-col items-center gap-6">
      <div
        role="button"
        tabIndex={0}
        onClick={toggle}
        onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && toggle()}
        className="h-72 w-full max-w-md cursor-pointer outline-none perspective-distant"
      >
        <div
          className={`relative h-full w-full transition-transform duration-700 ease-out transform-3d ${flipped ? 'rotate-y-180' : ''}`}
        >
          <div className={`${face} border border-line bg-surface-hover shadow-2xl shadow-indigo-500/10 backdrop-blur-xl dark:shadow-indigo-950/60`}>
            <span className="text-xs uppercase tracking-[0.2em] text-muted">слово</span>
            <span className="text-4xl font-semibold tracking-tight text-fg">{current.word}</span>
          </div>
          <div className={`${face} rotate-y-180 border border-indigo-400/30 bg-gradient-to-br from-indigo-500/30 to-violet-500/20 shadow-2xl shadow-indigo-500/20`}>
            <span className="text-xs uppercase tracking-[0.2em] text-indigo-600/70 dark:text-indigo-200/60">перевод</span>
            <span className="text-4xl font-semibold tracking-tight text-fg">{current.translation}</span>
          </div>
        </div>
      </div>

      <div className="flex gap-1.5" title={`Уровень изученности: ${level} из ${MAX_LEVEL}`}>
        {Array.from({ length: MAX_LEVEL }, (_, i) => (
          <span key={i} className={`h-1.5 w-8 rounded-full ${i < level ? 'bg-gradient-to-r from-indigo-400 to-violet-400' : 'bg-line'}`} />
        ))}
      </div>

      {flipped ? (
        <div className="flex gap-3">
          <button onClick={() => answer(false)} className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-6 py-2.5 text-sm font-semibold text-rose-600 dark:text-rose-200 transition hover:bg-rose-500/20 active:scale-95">
            Не знаю
          </button>
          <button onClick={() => answer(true)} className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-6 py-2.5 text-sm font-semibold text-emerald-700 dark:text-emerald-200 transition hover:bg-emerald-500/20 active:scale-95">
            Знаю
          </button>
        </div>
      ) : (
        <p className="text-sm text-muted">Нажмите на карточку, чтобы увидеть перевод</p>
      )}
    </div>
  )
}
