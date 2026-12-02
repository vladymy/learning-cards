// Уровень изученности слова: 0..MAX_LEVEL. «Знаю» +1, «Не знаю» −1.
export const MAX_LEVEL = 5

export interface WordProgress {
  level: number
  correct: number
  wrong: number
}

export type Progress = Record<string, WordProgress>

export function recordAnswer(progress: Progress, id: string, known: boolean): Progress {
  const prev = progress[id] ?? { level: 0, correct: 0, wrong: 0 }
  return {
    ...progress,
    [id]: {
      level: Math.min(MAX_LEVEL, Math.max(0, prev.level + (known ? 1 : -1))),
      correct: prev.correct + (known ? 1 : 0),
      wrong: prev.wrong + (known ? 0 : 1),
    },
  }
}

export function masteryPercent(p?: WordProgress): number {
  return Math.round(((p?.level ?? 0) / MAX_LEVEL) * 100)
}

// Слово — это его идентификатор, поэтому при переименовании переносим прогресс на новый ключ.
export function renameProgress(progress: Progress, from: string, to: string): Progress {
  if (from === to || !progress[from]) return progress
  const { [from]: moved, ...rest } = progress
  return { ...rest, [to]: moved }
}
