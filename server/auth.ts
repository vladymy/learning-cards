import { createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { storage } from './storage.js'

const SESSION_TTL_SEC = 60 * 60 * 24 * 30
const COOKIE = 'session'

export const USERNAME_RE = /^[a-z0-9_-]{3,32}$/

interface UserRecord {
  salt: string
  hash: string
}

function secret(): string {
  const s = process.env.SESSION_SECRET
  if (s) return s
  if (process.env.VERCEL) throw new Error('SESSION_SECRET не задан')
  return 'dev-only-secret' // локальная разработка
}

function hashPassword(password: string, salt: string): Promise<string> {
  return new Promise((res, rej) =>
    scrypt(password, salt, 64, (err, key) => (err ? rej(err) : res(key.toString('hex'))))
  )
}

const userPath = (username: string) => `users/${username}/user.json`

export async function createUser(username: string, password: string): Promise<boolean> {
  if (await storage.read(userPath(username))) return false
  const salt = randomBytes(16).toString('hex')
  const record: UserRecord = { salt, hash: await hashPassword(password, salt) }
  await storage.write(userPath(username), JSON.stringify(record))
  return true
}

export async function verifyUser(username: string, password: string): Promise<boolean> {
  const raw = await storage.read(userPath(username))
  if (!raw) return false
  const { salt, hash } = JSON.parse(raw) as UserRecord
  const actual = Buffer.from(await hashPassword(password, salt), 'hex')
  return timingSafeEqual(actual, Buffer.from(hash, 'hex'))
}

function sign(payload: string): string {
  return createHmac('sha256', secret()).update(payload).digest('hex')
}

export function sessionCookie(username: string): string {
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SEC
  const payload = `${username}.${exp}`
  const secure = process.env.VERCEL ? '; Secure' : ''
  return `${COOKIE}=${payload}.${sign(payload)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_TTL_SEC}${secure}`
}

export function clearCookie(): string {
  return `${COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`
}

// Возвращает имя пользователя из подписанной cookie или null.
export function getSessionUser(req: Request): string | null {
  const match = req.headers.get('cookie')?.match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`))
  if (!match) return null
  const parts = match[1].split('.')
  if (parts.length !== 3) return null
  const [username, exp, sig] = parts
  const expected = sign(`${username}.${exp}`)
  if (sig.length !== expected.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null
  if (Number(exp) < Date.now() / 1000 || !USERNAME_RE.test(username)) return null
  return username
}
