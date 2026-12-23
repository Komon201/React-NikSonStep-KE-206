const address = "http://127.0.0.1:3000/";
const requests = "maintenance_requests";

async function send(path, method = "GET", data) {
  const headers = { "Content-Type": "application/json" };
  const token = localStorage.getItem("to-token");
  if (token && path !== "rpc/login") {
    headers.Authorization = "Bearer " + token;
  }
  if (data && !path.startsWith("rpc/")) {
    headers.Prefer = "return=representation";
  }

  let response;
  try {
    response = await fetch(address + path, {
      method,
      headers,
      body: JSON.stringify(data)
    });
  } catch {
    throw new Error("Нет связи с сервером. Проверьте запуск PostgREST и PostgreSQL.");
  }

  if (!response.ok) {
    const error = await response.json();
    if (response.status === 401 && token && path !== "rpc/login") {
      localStorage.removeItem("to-token");
      window.location.replace("/login");
    }
    const messages = {
      "28000": "Неверный логин или пароль.",
      "23505": path.startsWith(requests) ? "Заявка с таким номером уже существует." : "Такое название уже есть.",
      "23514": "Приоритет должен быть от 1 до 3.",
      "23503": "Значение связано с заявкой. Проверьте записи в журнале.",
      "42501": "У вас нет прав на это действие.",
      "22001": "Слишком длинное значение.",
      "22P02": "Проверьте формат числа."
    };
    throw new Error(messages[error.code] || error.message || "Ошибка сервера");
  }
  if (response.status !== 204) {
    return response.json();
  }
}

export function login(username, password) {
  return send("rpc/login", "POST", { username, password });
}

export function getUser() {
  return send("rpc/me", "POST", {});
}

export function getRequests() {
  return send(requests + "?select=*,equipment(name),maintenance_types(name)&order=id.desc");
}

export async function getRequest(id) {
  const rows = await send(requests + "?id=eq." + id);
  if (!rows.length) throw new Error("Заявка больше не существует. Обновите журнал.");
  return rows[0];
}

export function getDictionary(table) {
  return send(table + "?order=name");
}

export async function saveRecord(table, id, fields) {
  if (!id) return send(table, "POST", fields);
  const rows = await send(table + "?id=eq." + id, "PATCH", fields);
  if (!rows.length) throw new Error("Запись не найдена. Обновите страницу.");
  return rows;
}

export function deleteRecord(table, id) {
  return send(table + "?id=eq." + id, "DELETE");
}
