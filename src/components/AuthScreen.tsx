import { useState } from 'react'
import { useAuth } from '../lib/useAuth'

export default function AuthScreen() {
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const auth = useAuth(mode)

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    auth.mutate({ username, password })
  }

  return (
    <form onSubmit={submit} className="glass mx-auto flex max-w-sm flex-col gap-3 p-6">
      <h2 className="text-lg font-semibold">{mode === 'login' ? 'Вход' : 'Регистрация'}</h2>
      <input
        className="field"
        placeholder="Имя пользователя"
        autoComplete="username"
        value={username}
        onChange={(e) => setUsername(e.target.value)}
      />
      <input
        className="field"
        type="password"
        placeholder="Пароль"
        autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
      />
      {auth.error && <p className="text-sm text-rose-500">{auth.error.message}</p>}
      <button className="btn-primary" disabled={auth.isPending}>
        {mode === 'login' ? 'Войти' : 'Создать аккаунт'}
      </button>
      <button
        type="button"
        className="text-sm text-muted hover:text-fg"
        onClick={() => {
          auth.reset()
          setMode(mode === 'login' ? 'register' : 'login')
        }}
      >
        {mode === 'login' ? 'Нет аккаунта? Зарегистрироваться' : 'Уже есть аккаунт? Войти'}
      </button>
    </form>
  )
}
