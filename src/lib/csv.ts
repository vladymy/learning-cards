export interface Word {
  id: string
  word: string
  translation: string
}

// Разбирает CSV с поддержкой кавычек, экранированных кавычек ("") и переносов строк внутри полей.
function parseRows(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let inQuotes = false

  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"'
          i++
        } else {
          inQuotes = false
        }
      } else {
        field += ch
      }
    } else if (ch === '"') {
      inQuotes = true
    } else if (ch === ',') {
      row.push(field)
      field = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else {
      field += ch
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field)
    rows.push(row)
  }
  return rows
}

// Первая строка — заголовок (word,translation); повторные заголовки (после склейки файлов) тоже пропускаем.
// Идентификатор слова — само слово, дубликаты отбрасываются.
export function parseWords(text: string): Word[] {
  const rows = parseRows(text.replace(/^﻿/, ''))
  const seen = new Set<string>()
  const words: Word[] = []
  for (const [word, translation] of rows.slice(1)) {
    const w = word?.trim()
    const t = translation?.trim()
    if (!w || !t || seen.has(w)) continue
    if (w.toLowerCase() === 'word' && t.toLowerCase() === 'translation') continue
    seen.add(w)
    words.push({ id: w, word: w, translation: t })
  }
  return words
}

function escapeField(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value
}

export function stringifyWords(words: Word[]): string {
  const lines = ['word,translation', ...words.map((w) => `${escapeField(w.word)},${escapeField(w.translation)}`)]
  return lines.join('\n') + '\n'
}
