export const PAGE_SIZE = 10

interface Props {
  total: number
  page: number
  onPage: (page: number) => void
}

// Номер страницы приводим к допустимому: после удаления слов или поиска он может выйти за границы.
export function paginate<T>(items: T[], page: number): { current: number; visible: T[]; pageCount: number } {
  const pageCount = Math.max(1, Math.ceil(items.length / PAGE_SIZE))
  const current = Math.min(page, pageCount - 1)
  return { current, pageCount, visible: items.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE) }
}

export default function Pagination({ total, page, onPage }: Props) {
  if (total === 0) return null
  const pageCount = Math.ceil(total / PAGE_SIZE)
  const current = Math.min(page, pageCount - 1)

  return (
    <div className="flex items-center justify-between text-sm text-muted">
      <span>
        {current * PAGE_SIZE + 1}–{Math.min((current + 1) * PAGE_SIZE, total)} из {total}
      </span>
      <div className="flex items-center gap-2">
        <button className="btn disabled:opacity-40" disabled={current === 0} onClick={() => onPage(current - 1)}>
          Назад
        </button>
        <span>{current + 1} / {pageCount}</span>
        <button className="btn disabled:opacity-40" disabled={current >= pageCount - 1} onClick={() => onPage(current + 1)}>
          Вперёд
        </button>
      </div>
    </div>
  )
}
