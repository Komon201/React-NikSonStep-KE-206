import { useState } from "react";
import Icon from "./Icon";

export default function VoiceInput({ onInsert }) {
  const [open, setOpen] = useState(false);
  const example = "При запуске оборудования слышен посторонний шум и ощущается сильная вибрация. Требуется диагностика.";

  function insert() {
    onInsert(example);
    setOpen(false);
  }

  return <div className="voice">
    <button type="button" className="voice-btn" aria-expanded={open} onClick={() => setOpen(!open)}>
      Пример расшифровки <span>Демо</span>
      <Icon name="down" size={16} />
    </button>
    {open && <div>
      <small>Пример расшифровки. Микрофон не используется.</small>
      <p>{example}</p>
      <button type="button" className="secondary" onClick={insert}>Добавить в описание</button>
    </div>}
  </div>;
}
