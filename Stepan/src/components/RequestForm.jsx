import { useState, useEffect } from "react";
import VoiceInput from "./VoiceInput";
import Icon from "./Icon";

export const statuses = ["Новая", "В работе", "Выполнена", "Отменена"];

function DictionarySelect({ title, items, value, onSelect }) {
  return <label>{title}
    <select value={value} onChange={e => onSelect(e.target.value)}>
      <option value="">Выберите из списка</option>
      {items.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
    </select>
  </label>;
}

export default function RequestForm({ record, equipment, types, onSave, onDelete, onClose, manual }) {
  const [form, setForm] = useState(record);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  function change(field, value) {
    setForm({ ...form, [field]: value });
    setError("");
  }

  function addText(text) {
    const description = (form.description.trim() + " " + text).trim();
    if (description.length > 1000) {
      setError("В описании не должно быть больше 1000 символов.");
      return;
    }
    change("description", description);
  }

  async function submit(event) {
    event.preventDefault();
    if (!form.request_number.trim()) return setError("Введите номер заявки.");
    if (!form.equipment_id || !form.maintenance_type_id) return setError("Выберите оборудование и вид обслуживания.");
    if (!form.description.trim()) return setError("Опишите неисправность или необходимые работы.");
    if (!form.priority) return setError("Укажите приоритет.");

    setBusy(true);
    try {
      await onSave(record.id, {
        request_number: form.request_number.trim().toUpperCase(),
        equipment_id: Number(form.equipment_id),
        maintenance_type_id: Number(form.maintenance_type_id),
        description: form.description.trim(),
        status: form.status,
        priority: Number(form.priority)
      });
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    try {
      await onDelete(record.id);
    } catch (e) {
      setConfirm(false);
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return <form className="panel editor" onSubmit={submit}>
    <div className="between">
      <h2>{record.id ? "Карточка заявки" : "Новая заявка"}</h2>
      <button className="icon" type="button" onClick={onClose} aria-label="Закрыть форму"><Icon name="close" /></button>
    </div>
    <div className="two">
      <label>Номер заявки
        <input maxLength={20} value={form.request_number} placeholder="ТО-1007"
          onChange={e => change("request_number", e.target.value)} />
      </label>
      <label>Статус
        <select value={form.status} onChange={e => change("status", e.target.value)}>
          {statuses.map(status => <option key={status}>{status}</option>)}
        </select>
      </label>
    </div>
    <DictionarySelect title="Оборудование" items={equipment} value={form.equipment_id}
      onSelect={value => change("equipment_id", value)} />
    <DictionarySelect title="Вид обслуживания" items={types} value={form.maintenance_type_id}
      onSelect={value => change("maintenance_type_id", value)} />
    <label>Приоритет
      <input type="number" value={form.priority} onChange={e => change("priority", e.target.value)} />
      <small>1 — низкий · 2 — средний · 3 — высокий</small>
    </label>
    <label>Описание
      <textarea rows="4" maxLength={1000} value={form.description}
        placeholder="Опишите неисправность или необходимые работы" onChange={e => change("description", e.target.value)} />
    </label>
    {!manual && <VoiceInput onInsert={addText} />}
    {error && <p className="error" role="alert">{error}</p>}
    {confirm ? <div className="confirm">
      <p>Удалить заявку {record.request_number}?</p>
      <div className="actions">
        <button type="button" className="secondary" onClick={() => setConfirm(false)}>Отмена</button>
        <button type="button" disabled={busy} className="danger" onClick={remove}>Да, удалить</button>
      </div>
    </div> : <div className="actions">
      {record.id && <button type="button" aria-label="Удалить заявку" title="Удалить заявку"
        className="delete" onClick={() => setConfirm(true)}><Icon name="trash" /></button>}
      <button disabled={busy} className="primary"><Icon name="check" size={17} />
        {record.id ? "Сохранить изменения" : "Создать заявку"}
      </button>
    </div>}
  </form>;
}
