import { useState } from 'react'
import api from '../utils/api'

export default function LoginPage() {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    try {
      await api('login', 'POST', Object.fromEntries(new FormData(event.currentTarget)))
      location.replace('/')
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return <main className="login">
      <form className="panel" onSubmit={submit}>
        <strong>Система подачи заявок на тех. обслуживание</strong>
        <h1>Вход в систему</h1>
        <p>Журнал неисправностей производства</p>
        <label>Логин<input name="login" autoComplete="username" required /></label>
        <label>Пароль<input type="password" name="password" autoComplete="current-password" required /></label>
        {error && <p role="alert">{error}</p>}
        <button disabled={busy}>{busy ? 'Проверяем…' : 'Войти'}</button>
      </form>
  </main>
}
