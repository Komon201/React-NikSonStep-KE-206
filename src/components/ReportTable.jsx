export default function ReportTable({ reports, areas, statuses, selected, onSelect }) {
  return <div className="panel scroll">
    <table>
      <thead><tr>
        <th>Наименование</th><th>Аппарат</th><th>Описание</th><th>Автор</th><th>Статус</th>
      </tr></thead>
      <tbody>{reports.map(row =>
        <tr key={row.id} className={selected === row.id ? 'active' : ''} onClick={() => onSelect(row)}>
          <td><button className="link">{row.code}</button></td>
          <td>{areas.find(item => item.id === row.area_id)?.name}</td>
          <td><div className="summary">{row.transcript}</div></td>
          <td>{row.name}</td>
          <td><span className="badge" data-status={row.status_id}>
            {statuses.find(item => item.id === row.status_id)?.name}
          </span></td>
        </tr>
      )}</tbody>
    </table>
  </div>
}
