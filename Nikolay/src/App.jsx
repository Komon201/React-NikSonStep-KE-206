import { useEffect, useState } from 'react'
import Header from './components/Header'
import LoginPage from './pages/LoginPage'
import JournalPage from './pages/JournalPage'
import UsersPage from './pages/UsersPage'
import api from './utils/api'

export default function App() {
  const [user, setUser] = useState(null)
  const [error, setError] = useState('')
  const login = location.pathname === '/login'
  const directory = location.pathname === '/admin'

  useEffect(() => {
    if (!login) api('me').then(setUser).catch(err => setError(err.message))
  }, [login])

  if (login) return <LoginPage />
  if (!user) return <main className="wrap">{error || 'Загрузка…'}</main>

  const admin = user.role === 'app_admin'
  return <>
    <Header user={user} directory={directory} onError={setError} />
    <main className="wrap">
      {error && <p role="alert">{error}</p>}
      {!directory && <JournalPage admin={admin} />}
      {directory && (admin ? <UsersPage /> : <h1>403 · Доступ запрещён</h1>)}
    </main>
  </>
}
