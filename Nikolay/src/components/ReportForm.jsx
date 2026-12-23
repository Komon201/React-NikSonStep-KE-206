import Lookup from './Lookup'

export default function ReportForm({ draft, setDraft, areas, statuses, admin, save, cancel, busy, error }) {
  return <form className="panel editor" onSubmit={event => {
    event.preventDefault()
    save(draft.id ? 'PUT' : 'POST')
  }}>
    <h2>{draft.id ? 'Заявка № ' + draft.id : 'Новая заявка'}</h2>
    <div className="fields">
      <label>Краткое наименование
        <input value={draft.code} onChange={e => setDraft({ ...draft, code: e.target.value })} />
      </label>
      <Lookup label="Аппарат" items={areas} value={draft.area_id}
        onChange={area_id => setDraft({ ...draft, area_id })} />
    </div>
    <div className="caption">
      <label htmlFor="description">Описание неисправности</label>
      <button type="button" className="voice" disabled>
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="9" y="2" width="6" height="13" rx="3" />
          <path d="M5 11a7 7 0 0 0 14 0M12 18v4M8 22h8" />
        </svg>
        Голосовой ввод <b>W.I.P</b>
      </button>
    </div>
    <textarea id="description" rows="4" value={draft.transcript}
      onChange={e => setDraft({ ...draft, transcript: e.target.value })} />
    {draft.id && <>
      <Lookup label="Статус" items={statuses} disabled={!admin} value={draft.status_id}
        onChange={status_id => setDraft({ ...draft, status_id })} />
      <label>Заметка администратора
        <textarea readOnly={!admin} value={draft.note}
          onChange={e => setDraft({ ...draft, note: e.target.value })} />
      </label>
    </>}
    {error && <p role="alert">{error}</p>}
    <div className="actions">
      <button disabled={busy}>{draft.id ? 'Сохранить изменения' : 'Создать заявку'}</button>
      <button disabled={busy} type="button" className="secondary" onClick={cancel}>Отмена</button>
      {admin && draft.id &&
        <button disabled={busy} className="danger" type="button" onClick={() => save('DELETE')}>Удалить</button>}
    </div>
  </form>
}
