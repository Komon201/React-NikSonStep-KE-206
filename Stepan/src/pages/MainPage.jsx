import { useEffect, useState } from "react";
import { useNavigate, useLocation, Link } from "react-router";
import { getRequests, getRequest, getDictionary, saveRecord, deleteRecord } from "../api";
import RequestForm, { statuses } from "../components/RequestForm";
import RequestTable from "../components/RequestTable";
import Icon from "../components/Icon";

export default function MainPage({ manual = false }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [requests, setRequests] = useState([]);
  const [equipment, setEquipment] = useState([]);
  const [types, setTypes] = useState([]);
  const [current, setCurrent] = useState(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(location.state?.notice || "");
  const [loading, setLoading] = useState(true);

  async function load() {
    setError("");
    setLoading(true);
    try {
      setEquipment(await getDictionary("equipment"));
      setTypes(await getDictionary("maintenance_types"));
      setRequests(await getRequests());
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    if (location.state?.notice) navigate("/journal", { replace: true });
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 3000);
    return () => clearTimeout(timer);
  }, [notice]);

  function newRequest() {
    let next = 1001;
    for (const row of requests) {
      if (/^ТО-\d{1,9}$/.test(row.request_number)) {
        next = Math.max(next, Number(row.request_number.slice(3)) + 1);
      }
    }
    return { request_number: "ТО-" + next, equipment_id: "", maintenance_type_id: "",
      priority: 2, description: "", status: "Новая" };
  }

  async function select(id) {
    if (loading || current?.id === id) return;
    setLoading(true);
    setError("");
    try {
      setCurrent(await getRequest(id));
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  function reset() {
    setStatus("");
    setSearch("");
  }

  async function save(id, fields) {
    await saveRecord("maintenance_requests", id, fields);
    if (manual) {
      navigate("/journal", { replace: true, state: { notice: "Заявка создана" } });
      return;
    }
    setCurrent(null);
    reset();
    setNotice(id ? "Изменения сохранены" : "Заявка создана");
    await load();
  }

  async function remove(id) {
    await deleteRecord("maintenance_requests", id);
    setCurrent(null);
    setNotice("Заявка удалена");
    await load();
  }

  if (manual) {
    return <main className="wrap manual-page">
      <Link to="/">← К выбору способа ввода</Link>
      {loading ? <p className="empty">Загрузка…</p> : error ?
        <p className="error" role="alert">{error} <button onClick={load}>Повторить</button></p> :
        <RequestForm record={newRequest()} equipment={equipment} types={types}
          manual onSave={save} onClose={() => navigate("/")} />}
    </main>;
  }

  const filtered = requests.filter(row => {
    const text = [row.request_number, row.equipment.name, row.maintenance_types.name, row.description].join(" ");
    return (!status || row.status === status) && text.toLowerCase().includes(search.trim().toLowerCase());
  });

  return <main className="wrap">
    <div className="between title">
      <h1>Журнал заявок <span>{requests.length}</span></h1>
      <button className="primary" onClick={() => setCurrent(newRequest())} disabled={loading || !!error || !!current}>
        <Icon name="plus" />Новая заявка
      </button>
    </div>
    {notice && <div role="status" className="toast"><Icon name="check" />{notice}</div>}
    {error && <p className="error" role="alert">{error} <button onClick={load}>Повторить</button></p>}
    <div className={current ? "workspace editing" : "workspace"}>
      <section className="panel journal">
        <div className="filters">
          <div className="field">
            <Icon name="search" />
            <input type="search" aria-label="Поиск заявок" placeholder="Поиск по номеру, оборудованию или описанию"
              value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <select aria-label="Фильтр по статусу" value={status} onChange={e => setStatus(e.target.value)}>
            <option value="">Все статусы</option>
            {statuses.map(s => <option key={s}>{s}</option>)}
          </select>
          {(status || search) && <button className="text" onClick={reset}>Сбросить</button>}
        </div>
        {loading && !requests.length ? <p className="empty">Загрузка…</p> :
          <RequestTable items={filtered} onSelect={select} selected={current?.id} />}
      </section>
      {current && <RequestForm key={current.id || "new"} record={current} equipment={equipment} types={types}
        onSave={save} onDelete={remove} onClose={() => setCurrent(null)} />}
    </div>
  </main>;
}
