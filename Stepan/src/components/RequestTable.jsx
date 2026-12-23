import { useState } from "react";
import Icon from "./Icon";
import { statuses } from "./RequestForm";

const priorities = ["", "Низкий", "Средний", "Высокий"];

export default function RequestTable({ items, selected, onSelect }) {
  const [sort, setSort] = useState("created_at");
  const [direction, setDirection] = useState(-1);

  function sortBy(field) {
    setDirection(field === sort ? -direction : 1);
    setSort(field);
  }

  const sorted = [...items].sort((a, b) => {
    const left = String(a[sort]);
    const right = String(b[sort]);
    return direction * left.localeCompare(right, "ru", { numeric: true });
  });

  function heading(field, title) {
    return <th><button onClick={() => sortBy(field)}>
      {title} {sort === field ? (direction === 1 ? "↑" : "↓") : <Icon name="sort" size={14} />}
    </button></th>;
  }

  return <div className="scroll">
    <table>
      <thead><tr>
        {heading("request_number", "Заявка")}
        <th>Оборудование и вид работ</th>
        {heading("priority", "Приоритет")}
        {heading("status", "Статус")}
        {heading("created_at", "Дата")}
      </tr></thead>
      <tbody>
        {sorted.map(row => <tr key={row.id} className={selected === row.id ? "selected" : ""}
          onClick={() => onSelect(row.id)}>
          <td><button className="number">{row.request_number}</button></td>
          <td><strong>{row.equipment.name}</strong><small>{row.maintenance_types.name}</small></td>
          <td><span className={"priority p" + row.priority}><i />{priorities[row.priority]}</span></td>
          <td><span className={"badge s" + statuses.indexOf(row.status)}>{row.status}</span></td>
          <td>{new Date(row.created_at).toLocaleDateString("ru-RU")}</td>
        </tr>)}
      </tbody>
    </table>
    {!items.length && <p className="empty">Заявки не найдены</p>}
  </div>;
}
