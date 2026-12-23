import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate, useParams, useSearchParams,
} from 'react-router';

const STATUS_LABELS = { new: 'Новая', accepted: 'Принята', in_progress: 'В работе', done: 'Выполнена' };
const PRIORITY_LABELS = { critical: 'Критический', high: 'Высокий', normal: 'Обычный', low: 'Низкий' };
const PRIORITY_ORDER = { critical: 0, high: 1, normal: 2, low: 3 };

async function api(path, options = {}) {
  const response = await fetch(`/api${path}`, {
    credentials: 'include',
    ...options,
    headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...options.headers },
  });
  const payload = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(payload?.error || `Ошибка запроса (${response.status})`);
    error.status = response.status;
    error.code = payload?.code;
    throw error;
  }
  return payload;
}

const AuthContext = createContext(null);
function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    api('/auth/me').then((data) => setUser(data.user)).catch(() => setUser(null)).finally(() => setLoading(false));
  }, []);
  const login = async (login, password) => {
    const data = await api('/auth/login', { method: 'POST', body: JSON.stringify({ login, password }) });
    setUser(data.user);
    return data.user;
  };
  const logout = async () => {
    try { await api('/auth/logout', { method: 'POST' }); } finally { setUser(null); }
  };
  return <AuthContext.Provider value={{ user, loading, login, logout }}>{children}</AuthContext.Provider>;
}
function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth должен использоваться внутри AuthProvider');
  return value;
}

const RequestsContext = createContext(null);
function RequestsProvider({ children }) {
  const { user } = useAuth();
  const [requests, setRequests] = useState([]);
  const [references, setReferences] = useState({ categories: [], statuses: [], equipment: [] });
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');

  const reload = async () => {
    if (!user) return;
    setLoading(true);
    setLoadError('');
    try {
      const [requestData, referenceData] = await Promise.all([api('/requests'), api('/references')]);
      setRequests(requestData.requests);
      setReferences(referenceData);
    } catch (error) {
      setLoadError(error.message);
    } finally { setLoading(false); }
  };
  useEffect(() => { if (user) reload(); else { setRequests([]); setReferences({ categories: [], statuses: [], equipment: [] }); } }, [user]);

  const addRequest = async (payload) => {
    const data = await api('/requests', { method: 'POST', body: JSON.stringify(payload) });
    await reload();
    return data.request;
  };
  const updateRequest = async (id, patch) => {
    if (Object.keys(patch).length === 1 && Object.hasOwn(patch, 'status')) {
      await api(`/requests/${encodeURIComponent(id)}/status`, { method: 'PATCH', body: JSON.stringify({ status: patch.status }) });
    } else {
      await api(`/requests/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(patch) });
    }
    await reload();
  };
  const removeRequest = async (id) => {
    await api(`/requests/${encodeURIComponent(id)}`, { method: 'DELETE' });
    await reload();
  };
  const addComment = async (id, comment) => {
    await api(`/requests/${encodeURIComponent(id)}/comments`, { method: 'POST', body: JSON.stringify({ comment }) });
    await reload();
  };
  return <RequestsContext.Provider value={{ requests, references, loading, loadError, reload, addRequest, updateRequest, removeRequest, addComment }}>{children}</RequestsContext.Provider>;
}
function useRequests() {
  const value = useContext(RequestsContext);
  if (!value) throw new Error('useRequests должен использоваться внутри RequestsProvider');
  return value;
}

function formatDateTime(value) {
  if (!value) return '—';
  return new Intl.DateTimeFormat('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(value));
}
function Icon({ name, size = 18, strokeWidth = 1.8 }) {
  const common = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true };
  const paths = {
    brand: <><path d="M3 12.5h4.2l2.2-5.2 4.1 9.4 2.2-5.1H21"/><path d="M18.5 5.5h2.5v2.5"/></>,
    grid: <><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></>,
    clipboard: <><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4.5h6a1.5 1.5 0 0 0-1.5-1.5h-3A1.5 1.5 0 0 0 9 4.5Z"/><path d="M8 10h8M8 14h8M8 18h5"/></>,
    gear: <><circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1 1.1 1.9-2 2-1.9-1.1-.1-.1a8 8 0 0 1-2 .8l-.5 2.2h-2.8l-.5-2.2a8 8 0 0 1-2-.8l-2 1.1-2-2 1.1-1.9a8 8 0 0 1-.8-2L3 12.5V9.7l2.2-.5a8 8 0 0 1 .8-2L4.9 5.3l2-2 1.9 1.1a8 8 0 0 1 2-.8l.5-2.2h2.8l.5 2.2a8 8 0 0 1 2 .8l1.9-1.1 2 2-1.1 1.9a8 8 0 0 1 .8 2l2.2.5v2.8l-2.2.5a8 8 0 0 1-.8 2Z"/></>,
    chart: <><path d="M4 19V5M4 19h17"/><path d="m7 15 4-4 3 2 5-6"/></>, search: <><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4.5 4.5"/></>,
    bell: <><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4"/></>, plus: <><path d="M12 5v14M5 12h14"/></>,
    chevron: <path d="m9 18 6-6-6-6"/>, down: <path d="m7 10 5 5 5-5"/>, arrow: <><path d="M5 12h14M13 6l6 6-6 6"/></>,
    wrench: <><path d="M14.7 6.3a5 5 0 0 0-6.4 6.4L3 18l3 3 5.3-5.3a5 5 0 0 0 6.4-6.4l-3.1 3.1-3.4-3.4 3.5-2.7Z"/></>,
    clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>, alert: <><path d="M10.3 3.9 2.5 17.4A1.8 1.8 0 0 0 4 20h16a1.8 1.8 0 0 0 1.5-2.6L13.7 3.9a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4M12 17h.01"/></>,
    check: <path d="m5 12 4 4L19 6"/>, filter: <><path d="M4 6h16M7 12h10M10 18h4"/></>, calendar: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></>,
    download: <><path d="M12 3v12M7 10l5 5 5-5M4 20h16"/></>, close: <><path d="m6 6 12 12M18 6 6 18"/></>,
    user: <><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></>, location: <><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></>,
    factory: <><path d="M3 21V9l6 3V9l6 3V5h6v16Z"/><path d="M7 17h2M13 17h2M18 9h1"/></>, file: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></>,
    logout: <><path d="M10 17l5-5-5-5M15 12H3"/><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6"/></>, shield: <><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/></>,
  };
  return <svg {...common}>{paths[name] || paths.grid}</svg>;
}
function StatusBadge({ status }) { return <span className={`status-badge status-${status}`}><span className="status-dot" />{STATUS_LABELS[status] || status}</span>; }
function PriorityBadge({ priority }) { return <span className={`priority-badge priority-${priority}`}><span className="priority-dot" />{PRIORITY_LABELS[priority] || priority}</span>; }
function SectionHeading({ eyebrow, title, description, action }) {
  return <div className="section-heading"><div>{eyebrow && <div className="eyebrow">{eyebrow}</div>}<h1>{title}</h1>{description && <p>{description}</p>}</div>{action && <div className="section-action">{action}</div>}</div>;
}
function StatCard({ label, value, note, icon, tone }) {
  return <div className="stat-card"><div className={`stat-icon ${tone}`}><Icon name={icon} size={19}/></div><div className="stat-card-body"><div className="stat-label">{label}</div><div className="stat-value-row"><strong>{value}</strong></div><div className="stat-note">{note}</div></div></div>;
}

function App() { return <AuthProvider><RequestsProvider><AppRoutes/></RequestsProvider></AuthProvider>; }
function AppRoutes() {
  const { user, loading } = useAuth();
  if (loading) return <div className="auth-loading"><div className="brand-mark"><Icon name="brand" size={25} strokeWidth={2}/></div><span>Проверка сессии…</span></div>;
  return <Routes>
    <Route path="/login" element={user ? <Navigate to="/" replace/> : <LoginPage/>}/>
    <Route path="/*" element={user ? <AppLayout/> : <Navigate to="/login" replace/>}/>
  </Routes>;
}
function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ login: 'operator', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (event) => {
    event.preventDefault(); setError('');
    if (!form.login.trim() || !form.password) { setError('Введите логин и пароль.'); return; }
    setBusy(true);
    try { await login(form.login.trim(), form.password); navigate('/', { replace: true }); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };
  return <main className="login-page"><section className="login-card"><div className="login-brand"><div className="brand-mark"><Icon name="brand" size={26} strokeWidth={2}/></div><div><strong>ПромСигнал</strong><span>ПРОИЗВОДСТВЕННЫЙ ПОРТАЛ</span></div></div><div className="login-title"><div className="eyebrow">АВТОРИЗАЦИЯ</div><h1>Вход в систему</h1><p>Введите учетные данные сотрудника предприятия.</p></div><form onSubmit={submit}><label className="form-field">Логин<input autoComplete="username" value={form.login} onChange={(e)=>setForm({...form,login:e.target.value})} placeholder="Логин"/></label><label className="form-field">Пароль<input type="password" autoComplete="current-password" value={form.password} onChange={(e)=>setForm({...form,password:e.target.value})} placeholder="Пароль"/></label>{error && <div className="form-error" role="alert">{error}</div>}<button className="primary-button full-button" type="submit" disabled={busy}>{busy?'Выполняется вход…':'Войти в систему'}</button></form><div className="login-hint"><strong>Демонстрационные учётные записи</strong><span>Оператор: operator / P7!mQ4xL9#vR2kT6zN</span><span>Администратор: admin / A3@kN8wD5!pX7rM2qV</span></div></section><div className="login-caption">Система регистрации и обработки производственных заявок</div></main>;
}

function AppLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { requests, loading, loadError, reload } = useRequests();
  const [createOpen, setCreateOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const newCount = requests.filter((request) => request.status === 'new').length;
  const pageTitle = location.pathname.startsWith('/requests/') ? 'Карточка заявки' : location.pathname === '/requests' ? 'Заявки' : location.pathname === '/equipment' ? 'Оборудование' : location.pathname === '/analytics' ? 'Аналитика' : location.pathname === '/admin' ? 'Администрирование' : location.pathname === '/settings' ? 'Настройки' : 'Обзор';
  const initials = user.name.split(' ').map((part)=>part[0]).slice(0,2).join('').toUpperCase();
  return <div className="app-shell">
    {mobileMenuOpen && <button className="mobile-scrim" aria-label="Закрыть меню" onClick={()=>setMobileMenuOpen(false)}/>}
    <aside className={`sidebar ${mobileMenuOpen?'sidebar-open':''}`}>
      <div className="brand-lockup"><div className="brand-mark"><Icon name="brand" size={25} strokeWidth={2}/></div><div className="brand-copy"><strong>ПромСигнал</strong><span>ПРОИЗВОДСТВЕННЫЙ ПОРТАЛ</span></div><button className="icon-button sidebar-close" onClick={()=>setMobileMenuOpen(false)} aria-label="Закрыть меню"><Icon name="close"/></button></div>
      <div className="plant-select"><div className="plant-select-icon"><Icon name="factory" size={17}/></div><div><strong>Завод № 1</strong><span>Основная площадка</span></div><Icon name="down" size={15}/></div>
      <div className="nav-caption">РАБОЧЕЕ ПРОСТРАНСТВО</div>
      <nav className="main-nav">
        <NavLink to="/" end className={({isActive})=>`nav-link ${isActive?'active':''}`} onClick={()=>setMobileMenuOpen(false)}><Icon name="grid"/><span>Обзор</span></NavLink>
        <NavLink to="/requests" className={({isActive})=>`nav-link ${isActive?'active':''}`} onClick={()=>setMobileMenuOpen(false)}><Icon name="clipboard"/><span>Заявки</span>{newCount>0&&<span className="nav-count">{newCount}</span>}</NavLink>
        <NavLink to="/equipment" className={({isActive})=>`nav-link ${isActive?'active':''}`} onClick={()=>setMobileMenuOpen(false)}><Icon name="wrench"/><span>Оборудование</span></NavLink>
        <NavLink to="/analytics" className={({isActive})=>`nav-link ${isActive?'active':''}`} onClick={()=>setMobileMenuOpen(false)}><Icon name="chart"/><span>Аналитика</span></NavLink>
        {user.role==='app_admin'&&<NavLink to="/admin" className={({isActive})=>`nav-link ${isActive?'active':''}`} onClick={()=>setMobileMenuOpen(false)}><Icon name="shield"/><span>Администрирование</span></NavLink>}
      </nav>
      <div className="sidebar-bottom">
        <NavLink to="/settings" className={({isActive})=>`nav-link settings-link ${isActive?'active':''}`} onClick={()=>setMobileMenuOpen(false)}><Icon name="gear"/><span>Настройки</span></NavLink>
        <div className="sidebar-user"><div className="avatar">{initials}</div><div className="sidebar-user-copy"><strong>{user.name}</strong><span>{user.role==='app_admin'?'Администратор':'Пользователь'}</span></div><button className="icon-button user-logout" title="Выйти" onClick={async()=>{await logout();navigate('/login',{replace:true});}}><Icon name="logout" size={17}/></button></div>
      </div>
    </aside>
    <main className="main-area"><header className="topbar"><div className="topbar-left"><button className="icon-button menu-toggle" onClick={()=>setMobileMenuOpen(true)} aria-label="Открыть меню"><span className="hamburger"/></button><div className="breadcrumb"><span>Завод № 1</span><Icon name="chevron" size={13}/><strong>{pageTitle}</strong></div></div><div className="topbar-right"><div className="topbar-date"><Icon name="calendar" size={15}/><span>{new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long',year:'numeric'}).format(new Date())}</span></div><div className="topbar-divider"/><div className="topbar-profile"><div className="avatar avatar-small">{initials}</div><div><strong>{user.name}</strong><span>{user.role==='app_admin'?'Администратор':'Сотрудник'}</span></div></div><button className="icon-button" title="Выйти" onClick={async()=>{await logout();navigate('/login',{replace:true});}}><Icon name="logout"/></button></div></header>
      <div className="page-content">{loadError&&<div className="form-error load-error">{loadError} <button className="text-link" onClick={reload}>Повторить</button></div>}{loading&&requests.length===0?<div className="empty-state">Загрузка данных из PostgreSQL…</div>:<Routes>
        <Route path="/" element={<DashboardPage onCreate={()=>setCreateOpen(true)}/>}/>
        <Route path="/requests" element={<RequestsPage onCreate={()=>setCreateOpen(true)}/>}/>
        <Route path="/requests/:id" element={<RequestDetailsPage/>}/>
        <Route path="/equipment" element={<EquipmentPage/>}/>
        <Route path="/analytics" element={<AnalyticsPage/>}/>
        <Route path="/settings" element={<SettingsPage/>}/>
        <Route path="/admin" element={user.role==='app_admin'?<AdminPage/>:<ForbiddenPage/>}/>
        <Route path="*" element={<NotFoundPage/>}/>
      </Routes>}</div>
      <footer className="app-footer"><span>© 2026 ПромСигнал</span><span>Недочукова С.А. · КЭ-206</span><span className="footer-status"><i/> Данные PostgreSQL</span></footer>
    </main>
    {createOpen&&<RequestFormModal onClose={()=>setCreateOpen(false)} onSaved={(request)=>{setCreateOpen(false);navigate(`/requests/${request.id}`);}}/>}
  </div>;
}

function DashboardPage({onCreate}) {
  const {requests}=useRequests();
  const active=requests.filter(r=>['new','accepted','in_progress'].includes(r.status)).length;
  const critical=requests.filter(r=>r.priority==='critical'&&r.status!=='done').length;
  const done=requests.filter(r=>r.status==='done').length;
  const urgent=[...requests].filter(r=>r.status!=='done').sort((a,b)=>PRIORITY_ORDER[a.priority]-PRIORITY_ORDER[b.priority]).slice(0,4);
  return <><SectionHeading eyebrow="ОПЕРАТИВНАЯ СВОДКА" title="Производство под контролем" description="Состояние производственных заявок на текущую смену." action={<button className="primary-button" onClick={onCreate}><Icon name="plus" size={17}/> Новая заявка</button>}/>
    <div className="welcome-strip"><div className="welcome-copy"><div className="welcome-kicker"><span className="live-indicator"/> ЕДИНЫЙ ЖУРНАЛ ПРОИЗВОДСТВА</div><h2>Все обращения — в одном месте</h2><p>Новые неисправности и экстренные ситуации доступны ответственным сотрудникам.</p></div><div className="welcome-meta"><div><span>Активных заявок</span><strong>{active}</strong></div><div className="welcome-meta-divider"/><div><span>Закрыто</span><strong>{done}</strong></div><div className="welcome-meta-divider"/><div><span>Критические</span><strong className="welcome-alert-value">{critical}</strong></div></div></div>
    <div className="stats-grid"><StatCard label="Всего заявок" value={requests.length} note="В базе PostgreSQL" icon="clipboard" tone="blue"/><StatCard label="Новые" value={requests.filter(r=>r.status==='new').length} note="Ожидают обработки" icon="clock" tone="amber"/><StatCard label="В работе" value={requests.filter(r=>['accepted','in_progress'].includes(r.status)).length} note="Приняты или выполняются" icon="wrench" tone="violet"/><StatCard label="Критические" value={critical} note="Требуют немедленного внимания" icon="alert" tone="red"/></div>
    <div className="dashboard-grid"><section className="panel recent-panel"><div className="panel-heading"><div><h3>Последние заявки</h3><p>Данные загружаются с сервера</p></div><Link to="/requests" className="text-link">Все заявки <Icon name="arrow" size={15}/></Link></div><RequestTable requests={requests.slice(0,5)}/></section><section className="panel urgent-panel"><div className="panel-heading"><div><h3>Требуют внимания</h3><p>Приоритетные обращения</p></div><span className="panel-counter">{urgent.length}</span></div><div className="urgent-list">{urgent.map(r=><Link to={`/requests/${r.id}`} key={r.id} className="urgent-item"><span className={`urgent-marker marker-${r.priority}`}/><span className="urgent-content"><b>{r.title}</b><small>{r.id} · {r.area}</small></span><Icon name="chevron" size={16}/></Link>)}</div>{urgent.length===0&&<div className="quiet-state">Нет необработанных заявок</div>}</section></div>
    <section className="panel quick-panel dashboard-quick"><div className="panel-heading"><div><h3>Быстрые действия</h3><p>Оперативная работа с обращениями</p></div></div><button className="quick-action" onClick={onCreate}><span className="quick-action-icon quick-blue"><Icon name="plus"/></span><span><b>Зарегистрировать заявку</b><small>Сообщить о неисправности</small></span><Icon name="chevron" size={16}/></button><Link className="quick-action" to="/equipment"><span className="quick-action-icon quick-purple"><Icon name="wrench"/></span><span><b>Оборудование</b><small>Справочник производственных активов</small></span><Icon name="chevron" size={16}/></Link></section>
  </>;
}
function RequestTable({requests}) {
  return <div className="table-wrap"><table className="data-table"><thead><tr><th>ЗАЯВКА</th><th>УЧАСТОК</th><th>ПРИОРИТЕТ</th><th>СТАТУС</th><th/></tr></thead><tbody>{requests.map(r=><tr key={r.id}><td><Link to={`/requests/${r.id}`} className="request-id">{r.id}</Link><span className="cell-title">{r.title}</span></td><td><span className="cell-muted">{r.area}</span></td><td><PriorityBadge priority={r.priority}/></td><td><StatusBadge status={r.status}/></td><td><Link to={`/requests/${r.id}`} className="row-arrow" aria-label={`Открыть ${r.id}`}><Icon name="chevron" size={17}/></Link></td></tr>)}</tbody></table>{requests.length===0&&<EmptyState title="Заявок пока нет" description="Создайте первую заявку, чтобы начать работу."/>}</div>;
}
function RequestsPage({onCreate}) {
  const {requests,references}=useRequests();
  const [params,setParams]=useSearchParams();
  const [query,setQuery]=useState(params.get('q')||'');
  const [status,setStatus]=useState('all'); const [priority,setPriority]=useState('all'); const [category,setCategory]=useState('all');
  useEffect(()=>setQuery(params.get('q')||''),[params]);
  const filtered=useMemo(()=>requests.filter(r=>{const q=query.trim().toLowerCase();return (!q||[r.id,r.title,r.area,r.equipment,r.reporter].some(v=>String(v||'').toLowerCase().includes(q)))&&(status==='all'||r.status===status)&&(priority==='all'||r.priority===priority)&&(category==='all'||String(r.categoryId)===category);}),[requests,query,status,priority,category]);
  return <><SectionHeading eyebrow="ОПЕРАТИВНЫЙ ЖУРНАЛ" title="Заявки" description="Добавление, редактирование и удаление записей основной таблицы PostgreSQL." action={<button className="primary-button" onClick={onCreate}><Icon name="plus" size={17}/> Создать заявку</button>}/><div className="list-summary-row"><div className="list-summary"><strong>{filtered.length}</strong><span>из {requests.length} заявок</span></div></div><section className="panel requests-panel"><div className="request-toolbar"><div className="search-field"><Icon name="search" size={17}/><input value={query} onChange={e=>{setQuery(e.target.value);setParams(e.target.value?{q:e.target.value}:{})}} placeholder="Поиск по номеру, названию или участку…"/></div><label className="sort-select"><span>Статус:</span><select value={status} onChange={e=>setStatus(e.target.value)}><option value="all">Любой</option>{Object.entries(STATUS_LABELS).map(([v,l])=><option value={v} key={v}>{l}</option>)}</select></label></div><div className="filter-panel"><label className="form-field">Приоритет<select value={priority} onChange={e=>setPriority(e.target.value)}><option value="all">Любой</option>{Object.entries(PRIORITY_LABELS).map(([v,l])=><option value={v} key={v}>{l}</option>)}</select></label><label className="form-field">Категория<select value={category} onChange={e=>setCategory(e.target.value)}><option value="all">Любая</option>{references.categories.map(c=><option value={String(c.id)} key={c.id}>{c.name}</option>)}</select></label><button className="secondary-button" onClick={()=>{setStatus('all');setPriority('all');setCategory('all');setQuery('');setParams({});}}>Сбросить</button></div><RequestTable requests={filtered}/><div className="table-footer"><span>Источник данных: API / PostgreSQL</span><span>{filtered.length} записей</span></div></section></>;
}
function RequestFormModal({onClose,onSaved,request}) {
  const {references,addRequest,updateRequest}=useRequests();
  const {user}=useAuth();
  const [form,setForm]=useState({title:request?.title||'',categoryId:String(request?.categoryId||references.categories[0]?.id||''),status:request?.status||'new',priority:request?.priority||'normal',equipmentId:request?.equipmentId?String(request.equipmentId):'',area:request?.area||'',reporter:request?.reporter||user.name,contact:request?.contact||'',description:request?.description||''});
  const [error,setError]=useState('');const [busy,setBusy]=useState(false);
  const set=(key,value)=>setForm(old=>({...old,[key]:value}));
  const submit=async(e)=>{e.preventDefault();setError('');if(!form.title.trim()||!form.reporter.trim()||!form.description.trim()||!form.area.trim()){setError('Заполните название, участок, заявителя и описание.');return;}if(form.title.trim().length>120||form.description.trim().length>1000){setError('Название должно содержать до 120 символов, описание — до 1000.');return;}setBusy(true);try{const payload={...form,categoryId:Number(form.categoryId),equipmentId:form.equipmentId?Number(form.equipmentId):null,title:form.title.trim(),reporter:form.reporter.trim(),area:form.area.trim(),description:form.description.trim(),contact:form.contact.trim()};let saved;if(request){await updateRequest(request.id,payload);saved={...request,...payload};}else{saved=await addRequest(payload);}onSaved(saved);}catch(err){setError(err.message);}finally{setBusy(false);}};
  return <div className="modal-backdrop" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)onClose();}}><section className="modal-card" role="dialog" aria-modal="true"><div className="modal-heading"><div><div className="eyebrow">{request?'РЕДАКТИРОВАНИЕ ЗАЯВКИ':'РЕГИСТРАЦИЯ ОБРАЩЕНИЯ'}</div><h2>{request?'Изменить заявку':'Новая заявка'}</h2><p>Данные сохраняются на сервере в PostgreSQL.</p></div><button className="icon-button" onClick={onClose} aria-label="Закрыть"><Icon name="close"/></button></div><form className="new-request-form" onSubmit={submit}><div className="form-grid">
    <label className="form-field form-span-2">Краткое название <b>*</b><input required maxLength={120} value={form.title} onChange={e=>set('title',e.target.value)} placeholder="Например, неисправность насоса НС-1"/></label>
    <label className="form-field">Категория <b>*</b><select required value={form.categoryId} onChange={e=>set('categoryId',e.target.value)}>{references.categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
    <label className="form-field">Статус<select value={form.status} onChange={e=>set('status',e.target.value)}>{references.statuses.map(item=><option key={item.id} value={item.code}>{item.name}</option>)}</select></label>
    <label className="form-field">Приоритет<select value={form.priority} onChange={e=>set('priority',e.target.value)}>{Object.entries(PRIORITY_LABELS).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
    <label className="form-field form-span-2">Оборудование<select value={form.equipmentId} onChange={e=>{const item=references.equipment.find(x=>String(x.id)===e.target.value);setForm(old=>({...old,equipmentId:e.target.value,area:item?.area||old.area}));}}><option value="">Не выбрано</option>{references.equipment.map(item=><option key={item.id} value={item.id}>{item.name} · {item.code}</option>)}</select></label>
    <label className="form-field">Участок <b>*</b><input required maxLength={100} value={form.area} onChange={e=>set('area',e.target.value)} placeholder="Например, механический цех"/></label>
    <label className="form-field">Заявитель <b>*</b><input required maxLength={100} value={form.reporter} onChange={e=>set('reporter',e.target.value)} placeholder="Фамилия и имя"/></label>
    <label className="form-field form-span-2">Контакт / смена<input maxLength={100} value={form.contact} onChange={e=>set('contact',e.target.value)} placeholder="Например, смена №2, пост 4"/></label>
    <label className="form-field form-span-2">Описание проблемы <b>*</b><textarea required maxLength={1000} rows="4" value={form.description} onChange={e=>set('description',e.target.value)} placeholder="Опишите неисправность, место и обстоятельства…"/></label>
  </div>{error&&<div className="form-error" role="alert">{error}</div>}<div className="modal-actions"><button type="button" className="secondary-button" onClick={onClose}>Отмена</button><button type="submit" className="primary-button" disabled={busy}>{busy?'Сохранение…':request?'Сохранить изменения':'Зарегистрировать заявку'}</button></div></form></section></div>;
}
function RequestDetailsPage() {
  const {id}=useParams();const navigate=useNavigate();const {requests,updateRequest,removeRequest,addComment}=useRequests();
  const request=requests.find(r=>r.id===id);const [comment,setComment]=useState('');const [showComment,setShowComment]=useState(false);const [editOpen,setEditOpen]=useState(false);const [error,setError]=useState('');
  if(!request)return <EmptyState title="Заявка не найдена" description="Возможно, она была удалена или ссылка устарела." action={<Link to="/requests" className="secondary-button">Вернуться к заявкам</Link>}/>;
  const statusChange=async(status)=>{setError('');try{await updateRequest(id,{status});}catch(err){setError(err.message);}};
  const addNote=async(e)=>{e.preventDefault();try{await addComment(id,comment.trim());setComment('');setShowComment(false);}catch(err){setError(err.message);}};
  const remove=async()=>{if(window.confirm(`Удалить заявку ${request.id}?`)){try{await removeRequest(id);navigate('/requests');}catch(err){setError(err.message);}}};
  return <><div className="back-row"><Link to="/requests" className="back-link"><Icon name="chevron" size={15}/> Все заявки</Link><span className="detail-breadcrumb">/ {request.id}</span></div><div className="detail-heading"><div><div className="detail-id-line"><span className="detail-id">{request.id}</span><StatusBadge status={request.status}/><PriorityBadge priority={request.priority}/></div><h1>{request.title}</h1><p>Создана {formatDateTime(request.createdAt)} · {request.reporter}</p></div><div className="detail-actions"><button className="secondary-button" onClick={()=>setEditOpen(true)}>Изменить</button><button className="secondary-button danger-outline" onClick={remove}><Icon name="close" size={15}/> Удалить</button></div></div>{error&&<div className="form-error">{error}</div>}<div className="details-layout"><div className="details-main-column"><section className="panel detail-panel"><div className="panel-heading"><div><h3>Описание обращения</h3><p>Информация при регистрации заявки</p></div><span className="detail-category">{request.category}</span></div><p className="detail-description">{request.description}</p><div className="detail-info-grid"><div><span>Участок</span><strong><Icon name="location" size={15}/> {request.area}</strong></div><div><span>Оборудование</span><strong><Icon name="wrench" size={15}/> {request.equipment||'Не указано'}</strong></div><div><span>Заявитель</span><strong><Icon name="user" size={15}/> {request.reporter}</strong></div><div><span>Контакт / смена</span><strong>{request.contact||'Не указан'}</strong></div></div></section><section className="panel detail-panel"><div className="panel-heading"><div><h3>История обработки</h3><p>Хронология действий по заявке</p></div><span className="history-count">{request.history?.length||0} событий</span></div><div className="timeline">{request.history?.map((item,index)=><div className="timeline-item" key={`${item.date}-${index}`}><div className={`timeline-marker ${index===0?'timeline-start':''}`}><Icon name={index===request.history.length-1?'check':'clock'} size={13}/></div><div className="timeline-content"><strong>{item.label}</strong><span>{formatDateTime(item.date)}</span><p>{item.detail}</p></div></div>)}</div></section>{showComment&&<section className="panel add-note-panel"><form onSubmit={addNote}><label htmlFor="dispatcher-note">Комментарий диспетчера</label><textarea id="dispatcher-note" rows="3" value={comment} onChange={e=>setComment(e.target.value)} placeholder="Добавьте уточнение по заявке…"/><div><button type="button" className="secondary-button" onClick={()=>setShowComment(false)}>Отмена</button><button type="submit" className="primary-button" disabled={!comment.trim()}>Сохранить комментарий</button></div></form></section>}</div><aside className="details-side-column"><section className="panel workflow-panel"><div className="panel-heading"><div><h3>Управление заявкой</h3><p>Изменение статуса обработки</p></div></div><div className="workflow-current"><span>Текущий статус</span><StatusBadge status={request.status}/></div><div className="workflow-actions">{request.status==='new'&&<button className="primary-button full-button" onClick={()=>statusChange('accepted')}><Icon name="check" size={16}/> Принять заявку</button>}{request.status==='accepted'&&<button className="primary-button full-button" onClick={()=>statusChange('in_progress')}><Icon name="wrench" size={16}/> Начать работу</button>}{request.status==='in_progress'&&<button className="success-button full-button" onClick={()=>statusChange('done')}><Icon name="check" size={16}/> Завершить заявку</button>}{request.status==='done'&&<button className="secondary-button full-button" onClick={()=>statusChange('in_progress')}>Возобновить заявку</button>}<button className="secondary-button full-button" onClick={()=>setShowComment(v=>!v)}><Icon name="file" size={16}/> Добавить комментарий</button></div><div className="workflow-footnote"><Icon name="alert" size={15}/> Изменения фиксируются в истории и PostgreSQL.</div></section><section className="panel info-panel"><h3>Служебная информация</h3><div><span>Номер заявки</span><strong>{request.id}</strong></div><div><span>Дата создания</span><strong>{formatDateTime(request.createdAt)}</strong></div><div><span>Последнее изменение</span><strong>{formatDateTime(request.updatedAt)}</strong></div><div><span>Источник</span><strong>Веб-интерфейс</strong></div></section></aside></div>{editOpen&&<RequestFormModal request={request} onClose={()=>setEditOpen(false)} onSaved={()=>setEditOpen(false)}/>}</>;
}
function EquipmentPage() {
  const {references}=useRequests();const [query,setQuery]=useState('');const [state,setState]=useState('all');
  const filtered=references.equipment.filter(item=>[item.name,item.code,item.area].some(v=>v.toLowerCase().includes(query.toLowerCase()))&&(state==='all'||item.state===state));
  return <><SectionHeading eyebrow="ПРОИЗВОДСТВЕННЫЕ АКТИВЫ" title="Оборудование" description="Справочник оборудования загружается с сервера через fetch."/><div className="equipment-summary"><div><span>В норме</span><strong>{references.equipment.filter(i=>i.state==='Работает').length}</strong><i className="equipment-summary-dot good"/></div><div><span>Требуют внимания</span><strong>{references.equipment.filter(i=>i.state==='Требует внимания').length}</strong><i className="equipment-summary-dot warning"/></div><div><span>Остановлены</span><strong>{references.equipment.filter(i=>i.state==='Остановлен').length}</strong><i className="equipment-summary-dot bad"/></div></div><section className="panel equipment-panel"><div className="equipment-toolbar"><div className="search-field"><Icon name="search" size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Поиск оборудования или участка…"/></div><label className="sort-select"><span>Состояние:</span><select value={state} onChange={e=>setState(e.target.value)}><option value="all">Любое</option><option>Работает</option><option>Требует внимания</option><option>Остановлен</option></select></label></div><div className="equipment-grid">{filtered.map(item=><article className="equipment-card" key={item.id}><div className="equipment-card-top"><div className="equipment-machine-icon"><Icon name="wrench" size={20}/></div><span className={`equipment-state ${item.state==='Работает'?'machine-good':item.state==='Остановлен'?'machine-bad':'machine-warning'}`}><i/>{item.state}</span></div><span className="equipment-id">{item.code}</span><h3>{item.name}</h3><p><Icon name="location" size={14}/> {item.area}</p><div className="health-heading"><span>Индекс состояния</span><strong>{item.health}%</strong></div><div className="health-bar"><i className={item.health>80?'health-good':item.health>50?'health-warning':'health-bad'} style={{width:`${item.health}%`}}/></div><div className="equipment-card-bottom"><span>Следующее ТО</span><strong>{item.next||'Не задано'}</strong></div></article>)}</div>{filtered.length===0&&<EmptyState title="Оборудование не найдено" description="Измените поисковый запрос или фильтр."/>}</section></>;
}
function AnalyticsPage() {
  const {requests}=useRequests();const total=requests.length;const done=requests.filter(r=>r.status==='done').length;const statuses=Object.entries(STATUS_LABELS).map(([key,label])=>({key,label,count:requests.filter(r=>r.status===key).length}));const priorities=Object.entries(PRIORITY_LABELS).map(([key,label])=>({key,label,count:requests.filter(r=>r.priority===key).length}));const max=Math.max(1,...priorities.map(x=>x.count));
  return <><SectionHeading eyebrow="ПОКАЗАТЕЛИ И ЭФФЕКТИВНОСТЬ" title="Аналитика" description="Показатели рассчитываются по данным из PostgreSQL."/><div className="stats-grid analytics-stats"><StatCard label="Всего зарегистрировано" value={total} note="Заявок в журнале" icon="clipboard" tone="blue"/><StatCard label="Завершено" value={done} note={`${total?Math.round(done/total*100):0}% от общего количества`} icon="check" tone="green"/><StatCard label="В обработке" value={requests.filter(r=>['accepted','in_progress'].includes(r.status)).length} note="Приняты или выполняются" icon="wrench" tone="violet"/><StatCard label="Новые" value={requests.filter(r=>r.status==='new').length} note="Ожидают назначения" icon="clock" tone="amber"/></div><div className="analytics-grid"><section className="panel analytics-panel"><div className="panel-heading"><div><h3>Распределение по статусам</h3><p>Текущее состояние заявок</p></div></div><div className="analytics-status-list">{statuses.map(i=><div className="analytics-status-row" key={i.key}><div className="analytics-status-name"><StatusBadge status={i.key}/></div><div className="analytics-track"><i className={`analytics-fill fill-${i.key}`} style={{width:`${total?i.count/total*100:0}%`}}/></div><strong>{i.count}</strong></div>)}</div></section><section className="panel analytics-panel"><div className="panel-heading"><div><h3>Приоритеты заявок</h3><p>Распределение по уровню важности</p></div></div><div className="priority-chart-list">{priorities.map(i=><div className="priority-chart-row" key={i.key}><div className="priority-chart-label"><PriorityBadge priority={i.key}/><strong>{i.count}</strong></div><div className="priority-chart-track"><i className={`priority-chart-fill fill-priority-${i.key}`} style={{width:`${i.count/max*100}%`}}/></div></div>)}</div></section></div></>;
}
function SettingsPage() {
  const {user}=useAuth();const initials=user.name.split(' ').map(p=>p[0]).slice(0,2).join('').toUpperCase();
  return <><SectionHeading eyebrow="ПРОФИЛЬ ПОЛЬЗОВАТЕЛЯ" title="Настройки" description="Учетная запись, полученная из таблицы auth.users."/><section className="panel settings-panel"><div className="settings-section-heading"><div className="settings-avatar">{initials}</div><div><h3>{user.name}</h3><p>Авторизованный пользователь системы.</p></div></div><div className="settings-form"><label className="form-field">Логин<input value={user.login} disabled/></label><label className="form-field">Имя<input value={user.name} disabled/></label><label className="form-field">Роль<input value={user.role==='app_admin'?'Администратор (app_admin)':'Пользователь (app_user)'} disabled/></label><label className="form-field">Источник учетной записи<input value="PostgreSQL · auth.users" disabled/></label></div></section></>;
}
function AdminPage() {
  const { reload: reloadMainData } = useRequests();
  const [data,setData]=useState({categories:[],statuses:[],users:[]});const [loading,setLoading]=useState(true);const [error,setError]=useState('');const [notice,setNotice]=useState('');
  const [categoryName,setCategoryName]=useState('');const [statusName,setStatusName]=useState('');const [statusCode,setStatusCode]=useState('');
  const [userForm,setUserForm]=useState({login:'',name:'',password:'',role:'app_user'});
  const load=async()=>{setLoading(true);try{const result=await api('/admin/data');setData(result);}catch(e){setError(e.message);}finally{setLoading(false);}};
  useEffect(()=>{load();},[]);
  const addCategory=async(e)=>{e.preventDefault();setError('');try{await api('/admin/categories',{method:'POST',body:JSON.stringify({name:categoryName})});setCategoryName('');setNotice('Категория добавлена.');load();reloadMainData();}catch(err){setError(err.message);}};
  const deleteCategory=async(id)=>{setError('');try{await api(`/admin/categories/${id}`,{method:'DELETE'});setNotice('Категория удалена.');load();reloadMainData();}catch(err){setError(err.message);}};
  const addStatus=async(e)=>{e.preventDefault();setError('');try{await api('/admin/statuses',{method:'POST',body:JSON.stringify({name:statusName,code:statusCode})});setStatusName('');setStatusCode('');setNotice('Статус добавлен.');load();reloadMainData();}catch(err){setError(err.message);}};
  const deleteStatus=async(id)=>{setError('');try{await api(`/admin/statuses/${id}`,{method:'DELETE'});setNotice('Статус удалён.');load();reloadMainData();}catch(err){setError(err.message);}};
  const addUser=async(e)=>{e.preventDefault();setError('');try{await api('/admin/users',{method:'POST',body:JSON.stringify(userForm)});setUserForm({login:'',name:'',password:'',role:'app_user'});setNotice('Пользователь создан.');load();}catch(err){setError(err.message);}};
  const runDemo=async(kind)=>{setError('');setNotice('');try{const result=await api(`/admin/demo/${kind}`,{method:'POST'});setNotice(result.message || 'Тестовый запрос выполнен.');}catch(err){setError(`${err.message}${err.code?` (код PostgreSQL: ${err.code})`:''}`);}};
  if(loading)return <div className="empty-state">Загрузка административных данных…</div>;
  return <><SectionHeading eyebrow="КОНТРОЛЬ ДОСТУПА: APP_ADMIN" title="Администрирование" description="Управление справочниками, учетными записями и демонстрация ограничений PostgreSQL."/><div className="admin-metrics"><div><span>Пользователей</span><strong>{data.users.length}</strong></div><div><span>Категорий</span><strong>{data.categories.length}</strong></div><div><span>Статусов</span><strong>{data.statuses.length}</strong></div></div>{error&&<div className="form-error" role="alert">{error}</div>}{notice&&<div className="admin-notice">{notice}</div>}
    <div className="admin-grid"><section className="panel admin-panel"><div className="panel-heading"><div><h3>Категории заявок</h3><p>Справочник request_categories</p></div></div><form className="admin-inline-form" onSubmit={addCategory}><input required maxLength={64} value={categoryName} onChange={e=>setCategoryName(e.target.value)} placeholder="Название новой категории"/><button className="primary-button" type="submit">Добавить</button></form><div className="admin-list">{data.categories.map(item=><div key={item.id}><span>{item.name}</span><button className="danger-text" onClick={()=>deleteCategory(item.id)}>Удалить</button></div>)}</div></section>
    <section className="panel admin-panel"><div className="panel-heading"><div><h3>Статусы</h3><p>Справочник request_statuses</p></div></div><form className="admin-inline-form two-fields" onSubmit={addStatus}><input required maxLength={24} pattern="[a-z][a-z0-9_]*" title="Латиница в нижнем регистре, цифры и _" value={statusCode} onChange={e=>setStatusCode(e.target.value)} placeholder="code"/><input required maxLength={64} value={statusName} onChange={e=>setStatusName(e.target.value)} placeholder="Название статуса"/><button className="primary-button" type="submit">Добавить</button></form><div className="admin-list">{data.statuses.map(item=><div key={item.id}><span>{item.name} <small>{item.code}</small></span><button className="danger-text" onClick={()=>deleteStatus(item.id)}>Удалить</button></div>)}</div></section></div>
    <section className="panel admin-panel"><div className="panel-heading"><div><h3>Пользователи системы</h3><p>Таблица auth.users · пароли хранятся в виде хешей</p></div></div><div className="table-wrap"><table className="data-table"><thead><tr><th>ID</th><th>ЛОГИН</th><th>ИМЯ</th><th>РОЛЬ</th></tr></thead><tbody>{data.users.map(u=><tr key={u.id}><td>{u.id}</td><td>{u.login}</td><td>{u.name}</td><td><span className="role-pill">{u.role}</span></td></tr>)}</tbody></table></div><form className="admin-user-form" onSubmit={addUser}><label className="form-field">Логин<input required minLength={3} maxLength={40} value={userForm.login} onChange={e=>setUserForm({...userForm,login:e.target.value})}/></label><label className="form-field">Имя<input required maxLength={120} value={userForm.name} onChange={e=>setUserForm({...userForm,name:e.target.value})}/></label><label className="form-field">Пароль<input required minLength={8} type="password" value={userForm.password} onChange={e=>setUserForm({...userForm,password:e.target.value})}/></label><label className="form-field">Роль<select value={userForm.role} onChange={e=>setUserForm({...userForm,role:e.target.value})}><option value="app_user">app_user</option><option value="app_admin">app_admin</option></select></label><button className="primary-button" type="submit">Создать пользователя</button></form></section>
    <section className="panel admin-panel"><div className="panel-heading"><div><h3>Проверка ограничений PostgreSQL</h3><p>Ошибки намеренно вызываются реальными INSERT-запросами, отклонёнными базой данных.</p></div></div><div className="constraint-demos"><div><strong>UNIQUE — дублирование номера заявки</strong><p>Сервер попробует вставить уже существующий request_number.</p><button className="secondary-button" onClick={()=>runDemo('unique')}>Вызвать ошибку UNIQUE</button></div><div><strong>CHECK — недопустимый приоритет</strong><p>Сервер отправит значение priority, отсутствующее в разрешённом списке.</p><button className="secondary-button" onClick={()=>runDemo('check')}>Вызвать ошибку CHECK</button></div><div><strong>Длина строки — varchar(120)</strong><p>Сервер отправит название из 121 символа непосредственно в PostgreSQL.</p><button className="secondary-button" onClick={()=>runDemo('length')}>Вызвать ошибку длины</button></div></div></section>
  </>;
}
function ForbiddenPage(){return <EmptyState title="403 — Доступ запрещён" description="Страница администратора доступна только пользователям с ролью app_admin." action={<Link to="/" className="secondary-button">Вернуться на главную</Link>}/>;}
function EmptyState({title,description,action}){return <div className="empty-state"><div className="empty-icon"><Icon name="clipboard" size={22}/></div><h3>{title}</h3><p>{description}</p>{action&&<div className="empty-action">{action}</div>}</div>;}
function NotFoundPage(){return <EmptyState title="Страница не найдена" description="Проверьте адрес или вернитесь к обзору." action={<Link to="/" className="primary-button">На главную</Link>}/>;}

export default App;
