import api from '../utils/api'

export default function Header({ user, directory, onError }) {
  async function logout() {
    try {
      await api('logout', 'POST', {})
      location.replace('/login')
    } catch (error) {
      onError(error.message)
    }
  }

  return <header>
    <div className="bar wrap">
      <strong>Тех. обслуживание</strong>
      <nav>
        <a href="/" aria-current={!directory ? 'page' : undefined}>Журнал</a>
        {user.role === 'app_admin' &&
          <a href="/admin" aria-current={directory ? 'page' : undefined}>Пользователи</a>}
      </nav>
      <span>{user.name}</span>
      <button className="secondary" onClick={logout}>Выйти</button>
    </div>
  </header>
}
