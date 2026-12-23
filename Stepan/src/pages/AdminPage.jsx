import { useState, useEffect } from "react";
import { getDictionary, saveRecord, deleteRecord } from "../api";
import Icon from "../components/Icon";

function Dictionary({ table, title }) {
  const [items, setItems] = useState([]);
  const [id, setId] = useState(null);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    try {
      setItems(await getDictionary(table));
    } catch (e) {
      setError(e.message);
    }
  }

  useEffect(() => { load(); }, [table]);

  function edit(item) {
    setId(item ? item.id : null);
    setName(item ? item.name : "");
    setError("");
  }

  async function save(event) {
    event.preventDefault();
    if (!name.trim()) return setError("Введите название.");
    setBusy(true);
    try {
      await saveRecord(table, id, { name: name.trim() });
      edit(null);
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function remove(item) {
    if (!window.confirm("Удалить «" + item.name + "» из справочника?")) return;
    setBusy(true);
    try {
      await deleteRecord(table, item.id);
      edit(null);
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return <section className="panel dict">
    <h2>{title}</h2>
    <form className="actions" onSubmit={save}>
      <input placeholder="Название" aria-label={title} value={name} maxLength={64}
        onChange={e => setName(e.target.value)} />
      <button className="primary" disabled={busy}>{id ? "Сохранить" : "Добавить"}</button>
      {id && <button className="icon" type="button" onClick={() => edit(null)}
        aria-label="Отменить"><Icon name="close" /></button>}
    </form>
    {error && <p className="error" role="alert">{error}</p>}
    {items.map(item => <div key={item.id} className={id === item.id ? "line active" : "line"}>
      <span>{item.name}</span>
      <button className="icon" aria-label={"Изменить " + item.name} disabled={busy}
        onClick={() => edit(item)}><Icon name="edit" size={17} /></button>
      <button className="icon" aria-label={"Удалить " + item.name} disabled={busy}
        onClick={() => remove(item)}><Icon name="trash" size={17} /></button>
    </div>)}
  </section>;
}

export default function AdminPage() {
  return <main className="wrap">
    <div className="title"><h1>Справочники</h1></div>
    <div className="dictionaries">
      <Dictionary table="equipment" title="Оборудование" />
      <Dictionary table="maintenance_types" title="Виды обслуживания" />
    </div>
  </main>;
}
