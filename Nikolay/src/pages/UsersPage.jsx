import { useState, useEffect } from 'react'
import api from '../utils/api'

export default function UsersPage() {
  const [users, setUsers] = useState([])
  const [error, setError] = useState('')
  useEffect(() => {
    api('users').then(setUsers).catch(err => setError(err.message))
  }, [])

  return <>
    <h1>Пользователи</h1>
    {error && <p role="alert">{error}</p>}
    <div className="panel scroll">
      <table>
        <thead><tr><th>Имя</th><th>Логин</th><th>Роль</th></tr></thead>
        <tbody>{users.map(user =>
          <tr key={user.login}>
            <td>{user.name}</td><td>{user.login}</td>
            <td>{user.role === 'app_admin' ? 'Администратор' : 'Оператор'}</td>
          </tr>
        )}</tbody>
      </table>
    </div>
  </>
}
