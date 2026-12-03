import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { del, get, put } from '@vercel/blob'

// Файлы пользователя лежат по путям вида users/<имя>/words.csv.
// Локально это папка data/, на Vercel — приватный Vercel Blob (включается, если задан BLOB_READ_WRITE_TOKEN).
export interface Storage {
  read(path: string): Promise<string | null>
  write(path: string, content: string): Promise<void>
  remove(path: string): Promise<void>
}

const DATA_DIR = resolve('data')

const fsStorage: Storage = {
  async read(path) {
    try {
      return await readFile(join(DATA_DIR, path), 'utf8')
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === 'ENOENT') return null
      throw e
    }
  },
  async write(path, content) {
    const file = join(DATA_DIR, path)
    await mkdir(dirname(file), { recursive: true })
    await writeFile(file, content)
  },
  async remove(path) {
    await rm(join(DATA_DIR, path), { force: true })
  },
}

const blobStorage: Storage = {
  async read(path) {
    const result = await get(path, { access: 'private', useCache: false })
    if (!result || result.statusCode !== 200) return null
    return new Response(result.stream).text()
  },
  async write(path, content) {
    await put(path, content, { access: 'private', addRandomSuffix: false, allowOverwrite: true })
  },
  async remove(path) {
    await del(path)
  },
}

export const storage: Storage = process.env.BLOB_READ_WRITE_TOKEN ? blobStorage : fsStorage

// У Blob на Hobby лимит ~15 записей в секунду — массовые операции нужно притормаживать.
export const WRITES_RATE_LIMITED = Boolean(process.env.BLOB_READ_WRITE_TOKEN)
