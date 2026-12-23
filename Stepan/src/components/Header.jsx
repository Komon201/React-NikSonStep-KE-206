import { NavLink } from "react-router";
import Icon from "./Icon";

export function Logo() {
  return <div className="logo">Техобслуживание от Букрина С.С.</div>;
}

export default function Header({ user, onExit }) {
  return <header><div className="wrap topbar">
    <Logo />
    <nav>
      <NavLink to="/"><Icon name="plus" />Создание заявки</NavLink>
      <NavLink to="/journal"><Icon name="book" />Журнал заявок</NavLink>
      {user.isAdmin && <NavLink to="/admin"><Icon name="grid" />Справочники</NavLink>}
    </nav>
    <div className="profile">
      <b>{user.name.split(" ").map(word => word[0]).join("")}</b>
      <div>{user.name}<small>{user.roleName}</small></div>
      <button className="icon" title="Выйти" aria-label="Выйти" onClick={onExit}><Icon name="exit" /></button>
    </div>
  </div></header>;
}
