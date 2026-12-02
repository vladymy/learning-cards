import { useState } from 'react'
import { recordAnswer, renameProgress, type Progress } from './lib/progress'
import { useLogout, useMe } from './lib/useAuth'
import { useTheme } from './lib/useTheme'
import { useProgress, useSaveProgress, useSaveWords, useWords } from './lib/useWords'
import AuthScreen from './components/AuthScreen'
import Training from './components/Training'
import Statistics from './components/Statistics'
import WordsEditor from './components/WordsEditor'

type Tab = 'training' | 'statistics' | 'words'

const TABS: { id: Tab; label: string }[] = [
  { id: 'training', label: 'Тренировка' },
  { id: 'statistics', label: 'Статистика' },
  { id: 'words', label: 'Слова' },
]

function Title() {
  return (
    <h1 className="bg-gradient-to-r from-zinc-900 via-indigo-700 to-violet-600 bg-clip-text text-3xl font-semibold tracking-tight text-transparent dark:from-white dark:via-indigo-200 dark:to-violet-300">
      Learning Cards
    </h1>
  )
}

function ThemeToggle() {
  const { dark, toggle } = useTheme()
  return (
    <button className="btn" onClick={toggle} title="Сменить тему" aria-label="Сменить тему">
      {dark ? '☀️' : '🌙'}
    </button>
  )
}

export default function App() {
  const { data: me, isLoading: meLoading } = useMe()

  return (
    <div className="mx-auto max-w-3xl px-5 py-8">
      {meLoading ? null : me ? (
        <Workspace username={me.username} />
      ) : (
        <div className="flex flex-col items-center gap-8">
          <div className="flex w-full items-center justify-between">
            <Title />
            <ThemeToggle />
          </div>
          <AuthScreen />
        </div>
      )}
    </div>
  )
}

function Workspace({ username }: { username: string }) {
  const [tab, setTab] = useState<Tab>('training')
  const words = useWords()
  const progressQuery = useProgress()
  const { mutate: saveWords } = useSaveWords()
  const { mutate: saveProgress } = useSaveProgress()
  const logout = useLogout()

  const error = words.error ?? progressQuery.error
  const ready = words.data && progressQuery.data
  const progress = progressQuery.data ?? {}

  const updateProgress = (update: (prev: Progress) => Progress) => saveProgress(update(progress))

  return (
    <>
      <header className="flex flex-col items-center gap-6">
        <div className="flex w-full items-center justify-between gap-3">
          <Title />
          <div className="flex items-center gap-2">
            <span className="hidden text-sm text-muted sm:inline">{username}</span>
            <ThemeToggle />
            <button className="btn" onClick={() => logout.mutate()}>
              Выйти
            </button>
          </div>
        </div>
        <nav className="glass flex gap-1 rounded-full p-1">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`rounded-full px-5 py-2 text-sm font-medium transition ${
                tab === t.id
                  ? 'bg-gradient-to-r from-indigo-500 to-violet-500 text-white shadow-lg shadow-indigo-500/30'
                  : 'text-muted hover:text-fg'
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>
      </header>
      <main className="mt-10">
        {error && <p className="text-center text-rose-500">{error.message}</p>}
        {!error && !ready && <p className="text-center text-muted">Загрузка…</p>}
        {ready && tab === 'training' && (
          <Training
            words={words.data}
            progress={progress}
            onAnswer={(id, known) => updateProgress((p) => recordAnswer(p, id, known))}
          />
        )}
        {ready && tab === 'statistics' && <Statistics words={words.data} progress={progress} />}
        {ready && tab === 'words' && (
          <WordsEditor
            words={words.data}
            onSave={saveWords}
            onRename={(from, to) => updateProgress((p) => renameProgress(p, from, to))}
          />
        )}
      </main>
    </>
  )
}
