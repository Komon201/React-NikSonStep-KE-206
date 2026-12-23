import { Link, useSearchParams } from "react-router";
import MainPage from "./MainPage";
import Icon from "../components/Icon";
import "../creation.css";

function Wave() {
  const heights = [6, 12, 8, 20, 32, 18, 8, 24, 50, 36, 16, 10, 28, 62, 88, 52, 26, 42, 68, 34, 16, 30, 12, 6];
  return <div className="wave" aria-hidden="true">
    {heights.map((height, i) => <i key={i} style={{ height }} />)}
  </div>;
}

export default function CreatePage() {
  const [params] = useSearchParams();
  if (params.has("manual")) return <MainPage manual />;

  return <main className="wrap start-page">
    <h1>Заявка на техобслуживание</h1>
    <p>Назовите оборудование и опишите неисправность.<br />
      Перед отправкой вы сможете проверить и исправить заявку.</p>
    <div className="recorder">
      <Wave />
      <button type="button" className="record" disabled aria-describedby="mic-info">
        <Icon name="mic" size={76} />
        Начать запись
      </button>
      <Wave />
    </div>
    <small id="mic-info">Голосовой ввод пока недоступен</small>
    <Link className="manual-link secondary" to="/?manual">
      <Icon name="edit" size={21} />Заполнить заявку вручную
    </Link>
  </main>;
}
