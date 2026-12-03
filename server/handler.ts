import { clearCookie, createUser, getSessionUser, sessionCookie, USERNAME_RE, verifyUser } from './auth.js'
import { createGroup, createGroups, deleteGroup, GROUP_ID_RE, listGroups, MAX_GROUPS, progressPath, renameGroup, wordsPath } from './groups.js'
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

    if (route === 'GET /api/groups') return json(await listGroups(username))

    if (route === 'POST /api/groups') {
      const body = (await req.json().catch(() => null)) as { name?: unknown; csv?: unknown } | null
      const name = typeof body?.name === 'string' ? body.name.trim() : ''
      if (!name || name.length > 50) return json({ error: 'Название: от 1 до 50 символов' }, 400)
      if ((await listGroups(username)).length >= MAX_GROUPS) return json({ error: 'Слишком много групп' }, 400)
      const csv = typeof body?.csv === 'string' ? body.csv : 'word,translation\n'
      return json(await createGroup(username, name, csv), 201)
    }

    if (route === 'POST /api/groups/batch') {
      const body = (await req.json().catch(() => null)) as { groups?: unknown } | null
      const items = Array.isArray(body?.groups) ? (body.groups as { name?: unknown; csv?: unknown }[]) : []
      const valid = items.every(
        (g) => typeof g?.name === 'string' && g.name.trim() && g.name.length <= 50 && typeof g.csv === 'string',
      )
      if (items.length === 0 || !valid) return json({ error: 'Неверный формат' }, 400)
      if ((await listGroups(username)).length + items.length > MAX_GROUPS) return json({ error: 'Слишком много групп' }, 400)
      const list = items.map((g) => ({ name: (g.name as string).trim(), csv: g.csv as string }))
      return json(await createGroups(username, list), 201)
    }

    const m = new URL(req.url).pathname.replace(/\/$/, '').match(/^\/api\/groups\/([^/]+)(?:\/(words|progress))?$/)
    if (m) {
      const [, id, part] = m
      const groups = await listGroups(username)
      if (!GROUP_ID_RE.test(id) || !groups.some((g) => g.id === id)) return json({ error: 'Группа не найдена' }, 404)

      if (!part && req.method === 'PUT') {
        const body = (await req.json().catch(() => null)) as { name?: unknown } | null
        const name = typeof body?.name === 'string' ? body.name.trim() : ''
        if (!name || name.length > 50) return json({ error: 'Название: от 1 до 50 символов' }, 400)
        return json(await renameGroup(username, id, name))
      }
      if (!part && req.method === 'DELETE') {
        if (groups.length <= 1) return json({ error: 'Нельзя удалить последнюю группу' }, 400)
        await deleteGroup(username, id)
        return json({ ok: true })
      }

      if (part === 'words' && req.method === 'GET') {
        const csv = (await storage.read(wordsPath(username, id))) ?? 'word,translation\n'
        return new Response(csv, { headers: { 'content-type': 'text/csv; charset=utf-8' } })
      }
      if (part === 'words' && req.method === 'PUT') {
        await storage.write(wordsPath(username, id), await req.text())
        return json({ ok: true })
      }

      if (part === 'progress' && req.method === 'GET') {
        const raw = (await storage.read(progressPath(username, id))) ?? '{}'
        return new Response(raw, { headers: { 'content-type': 'application/json' } })
      }
      if (part === 'progress' && req.method === 'PUT') {
        const body = await req.json().catch(() => null)
        if (typeof body !== 'object' || body === null || Array.isArray(body)) return json({ error: 'Неверный формат' }, 400)
        await storage.write(progressPath(username, id), JSON.stringify(body))
        return json({ ok: true })
      }
    }

    return json({ error: 'Не найдено' }, 404)
  } catch (e) {
    console.error(e)
    return json({ error: 'Ошибка сервера' }, 500)
  }
}
