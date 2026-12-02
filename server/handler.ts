import { clearCookie, createUser, getSessionUser, sessionCookie, USERNAME_RE, verifyUser } from './auth.js'
import { SEED_WORDS } from './seed.js'
import { storage } from './storage.js'

const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', ...headers } })

const withCookie = (data: unknown, cookie: string, status = 200) =>
  json(data, status, { 'set-cookie': cookie })

async function credentials(req: Request): Promise<{ username: string; password: string } | null> {
  const body = (await req.json().catch(() => null)) as { username?: unknown; password?: unknown } | null
  if (typeof body?.username !== 'string' || typeof body.password !== 'string') return null
  return { username: body.username.trim().toLowerCase(), password: body.password }
}

export async function handle(req: Request): Promise<Response> {
  try {
    const route = `${req.method} ${new URL(req.url).pathname.replace(/\/$/, '')}`

    if (route === 'POST /api/register') {
      const c = await credentials(req)
      if (!c || !USERNAME_RE.test(c.username))
        return json({ error: 'Имя: 3–32 символа, латиница, цифры, _ и -' }, 400)
      if (c.password.length < 6) return json({ error: 'Пароль — минимум 6 символов' }, 400)
      if (!(await createUser(c.username, c.password))) return json({ error: 'Такое имя уже занято' }, 409)
      await storage.write(`users/${c.username}/words.csv`, SEED_WORDS)
      await storage.write(`users/${c.username}/progress.json`, '{}')
      return withCookie({ username: c.username }, sessionCookie(c.username), 201)
    }

    if (route === 'POST /api/login') {
      const c = await credentials(req)
      if (!c || !USERNAME_RE.test(c.username) || !(await verifyUser(c.username, c.password)))
        return json({ error: 'Неверное имя или пароль' }, 401)
      return withCookie({ username: c.username }, sessionCookie(c.username))
    }

    if (route === 'POST /api/logout') return withCookie({ ok: true }, clearCookie())

    const username = getSessionUser(req)
    if (!username) return json({ error: 'Требуется вход' }, 401)

    if (route === 'GET /api/me') return json({ username })

    if (route === 'GET /api/words') {
      const csv = (await storage.read(`users/${username}/words.csv`)) ?? SEED_WORDS
      return new Response(csv, { headers: { 'content-type': 'text/csv; charset=utf-8' } })
    }
    if (route === 'PUT /api/words') {
      await storage.write(`users/${username}/words.csv`, await req.text())
      return json({ ok: true })
    }

    if (route === 'GET /api/progress') {
      const raw = (await storage.read(`users/${username}/progress.json`)) ?? '{}'
      return new Response(raw, { headers: { 'content-type': 'application/json' } })
    }
    if (route === 'PUT /api/progress') {
      const body = await req.json().catch(() => null)
      if (typeof body !== 'object' || body === null || Array.isArray(body)) return json({ error: 'Неверный формат' }, 400)
      await storage.write(`users/${username}/progress.json`, JSON.stringify(body))
      return json({ ok: true })
    }

    return json({ error: 'Не найдено' }, 404)
  } catch (e) {
    console.error(e)
    return json({ error: 'Ошибка сервера' }, 500)
  }
}
