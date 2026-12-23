import { useState } from "react";
import { Logo } from "../components/Header";
import Icon from "../components/Icon";
import "./LoginPage.css";

export default function LoginPage({ onLogin }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (!username.trim() || !password) {
      setError("Введите логин и пароль.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await onLogin(username.trim(), password);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return <main className="login-page">
    <div className="login">
    <section className="blueprint">
      <Logo />
      <h1>Заявки на техническое<br />обслуживание</h1>
      <div className="project-info">
        <p>Проектная работа по дисциплине<br />
          <strong>«Разработка Web-приложений»</strong>
        </p>
        <p><strong>Цель:</strong> разработать веб-интерфейс для составления заявки на техническое обслуживание.</p>
      </div>
      <p className="project-variant">Вариант интерфейса № 3</p>
    </section>
    <section className="entry">
      <form onSubmit={submit}>
        <h2>Вход в систему</h2>
        <p>Введите данные учётной записи сотрудника</p>
        <label htmlFor="login">Логин</label>
        <div className="field">
          <Icon name="user" />
          <input id="login" autoComplete="username" placeholder="Введите логин" value={username}
            onChange={e => setUsername(e.target.value)} />
        </div>
        <label htmlFor="password">Пароль</label>
        <div className="field">
          <Icon name="lock" />
          <input id="password" autoComplete="current-password" type={visible ? "text" : "password"}
            placeholder="Введите пароль" value={password} onChange={e => setPassword(e.target.value)} />
          <button type="button" className="icon" aria-label={visible ? "Скрыть пароль" : "Показать пароль"}
            onClick={() => setVisible(!visible)}><Icon name={visible ? "hidden" : "eye"} /></button>
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="primary" disabled={busy}>{busy ? "Проверка…" : "Войти"}</button>
      </form>
    </section>
    </div>
  </main>;
}
