import { useEffect, useState } from 'react'
import ReportForm from '../components/ReportForm'
import ReportTable from '../components/ReportTable'
import api from '../utils/api'

export default function JournalPage({ admin }) {
  const [data, setData] = useState(null)
  const [draft, setDraft] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    api('reports').then(setData).catch(err => setError(err.message))
  }, [])

  function select(row) {
    setDraft(row)
    setError('')
  }

  async function save(method) {
    if (method !== 'DELETE' && (!draft.code.trim() || !draft.transcript.trim())) {
      setError('Укажите краткое наименование и описание неисправности')
      return
    }
    if (method === 'DELETE' && !confirm('Удалить заявку?')) return
    setBusy(true)
    try {
      await api(draft.id ? 'reports/' + draft.id : 'reports', method, draft)
      select(null)
      setData(await api('reports'))
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  if (!data) return <p>{error || 'Загрузка…'}</p>
  const { areas, statuses, reports } = data
  return <>
    <div className="title">
      <h1>{admin ? 'Все заявки' : 'Мои заявки'}</h1>
      {!draft && <button disabled={busy} onClick={() => select({ code: '', area_id: areas[0].id, transcript: '' })}>
        + Новая заявка
      </button>}
    </div>
    {draft && <ReportForm draft={draft} setDraft={setDraft} areas={areas} statuses={statuses}
      admin={admin} save={save} cancel={() => select(null)} busy={busy} error={error} />}
    {!draft && error && <p role="alert">{error}</p>}
    {reports.length > 0 ? <ReportTable reports={reports} areas={areas} statuses={statuses}
      selected={draft?.id} onSelect={row => {
        if (!busy) {
          select(row)
          window.scrollTo(0, 0)
        }
      }} /> : !draft && <div className="panel empty">
        <h2>Заявок пока нет</h2>
        <p>Чтобы сообщить о неисправности, нажмите «Новая заявка».</p>
      </div>}
  </>
}
