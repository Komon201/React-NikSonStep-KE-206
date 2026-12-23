import { useEffect, useState } from "react";
import { Routes, Route, Navigate, Link } from "react-router";
import { getUser, login } from "./api";
import Header from "./components/Header";
import LoginPage from "./pages/LoginPage";
import CreatePage from "./pages/CreatePage";
import MainPage from "./pages/MainPage";
import AdminPage from "./pages/AdminPage";

function ErrorPage({ code, message }) {
  return <main className="notice">
    <h1>Ошибка {code}</h1>
    <p>{message}</p>
    <Link to="/journal">Вернуться в журнал</Link>
  </main>;
}

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (localStorage.getItem("to-token")) {
      getUser().then(setUser).catch(() => setUser(null)).finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  async function signIn(username, password) {
    const result = await login(username, password);
    localStorage.setItem("to-token", result.token);
    setUser(await getUser());
  }

  function signOut() {
    localStorage.removeItem("to-token");
    setUser(null);
  }

  if (loading) return <p className="notice">Загрузка…</p>;

  if (!user || user.role === "anon") {
    return <Routes>
      <Route path="/login" element={<LoginPage onLogin={signIn} />} />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>;
  }

  return <div className="app">
    <Header user={user} onExit={signOut} />
    <Routes>
      <Route path="/" element={<CreatePage />} />
      <Route path="/journal" element={<MainPage />} />
      <Route path="/login" element={<Navigate to="/" replace />} />
      <Route path="/admin" element={user.isAdmin ? <AdminPage /> :
        <ErrorPage code="403" message="Этот раздел доступен только администратору." />} />
      <Route path="*" element={<ErrorPage code="404" message="Страница не найдена." />} />
    </Routes>
  </div>;
}
