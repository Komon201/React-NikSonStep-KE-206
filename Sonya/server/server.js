import 'dotenv/config';
import express from 'express';
import cookieParser from 'cookie-parser';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { pool } from './db.js';

const app = express();
const PORT = Number(process.env.API_PORT || 3001);
const JWT_SECRET = process.env.JWT_SECRET || 'development-secret-change-before-deployment';
const COOKIE_NAME = 'promsignal_token';
const COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  maxAge: 8 * 60 * 60 * 1000,
  path: '/',
};

app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

function asyncRoute(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}
function requireAuth(req, res, next) {
  const token = req.cookies[COOKIE_NAME];
  if (!token) return res.status(401).json({ error: 'Требуется авторизация.' });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    res.clearCookie(COOKIE_NAME, COOKIE_OPTIONS);
    return res.status(401).json({ error: 'Сессия истекла. Войдите снова.' });
  }
}
function requireAdmin(req, res, next) {
  if (req.user?.role !== 'app_admin') return res.status(403).json({ error: 'Доступ запрещён. Требуется роль app_admin.' });
  next();
}
function cleanString(value, maxLength) {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
}
function mapRequest(row) {
  return {
    id: row.request_number,
    title: row.title,
    description: row.description,
    categoryId: row.category_id,
    category: row.category_name,
    status: row.status_code,
    priority: row.priority,
    equipmentId: row.equipment_id,
    equipment: row.equipment_name || 'Не указано',
    equipmentCode: row.equipment_code || '',
    area: row.area,
    reporter: row.reporter,
    contact: row.contact || '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    history: row.history || [],
  };
}
const REQUEST_SELECT = `
  SELECT r.id, r.request_number, r.title, r.description, r.category_id,
         c.name AS category_name, s.code AS status_code, r.priority,
         r.equipment_id, e.name AS equipment_name, e.code AS equipment_code,
         r.area, r.reporter, r.contact, r.created_at, r.updated_at,
         COALESCE((SELECT json_agg(json_build_object(
           'label', h.event, 'date', h.created_at, 'detail', h.details
         ) ORDER BY h.created_at ASC) FROM request_history h WHERE h.request_id=r.id), '[]'::json) AS history
  FROM requests r
  JOIN request_categories c ON c.id=r.category_id
  JOIN request_statuses s ON s.id=r.status_id
  LEFT JOIN equipment e ON e.id=r.equipment_id`;
async function getRequestByNumber(requestNumber) {
  const result = await pool.query(`${REQUEST_SELECT} WHERE r.request_number=$1`, [requestNumber]);
  return result.rows[0] ? mapRequest(result.rows[0]) : null;
}

app.get('/api/health', asyncRoute(async (_req, res) => {
  await pool.query('SELECT 1');
  res.json({ status: 'ok', database: 'connected' });
}));

app.post('/api/auth/login', asyncRoute(async (req, res) => {
  const login = cleanString(req.body?.login, 100);
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!login || !password) return res.status(400).json({ error: 'Введите логин и пароль.' });
  const result = await pool.query('SELECT id, login, role, name, pass_hash FROM auth.users WHERE login=$1', [login]);
  const user = result.rows[0];
  if (!user || !(await bcrypt.compare(password, user.pass_hash))) {
    return res.status(401).json({ error: 'Неверный логин или пароль.' });
  }
  const safeUser = { id: user.id, login: user.login, role: user.role, name: user.name };
  const token = jwt.sign(safeUser, JWT_SECRET, { expiresIn: '8h' });
  res.cookie(COOKIE_NAME, token, COOKIE_OPTIONS);
  res.json({ user: safeUser });
}));
app.post('/api/auth/logout', (_req, res) => {
  res.clearCookie(COOKIE_NAME, { ...COOKIE_OPTIONS, maxAge: undefined });
  res.json({ message: 'Выход выполнен.' });
});
app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({ user: { id: req.user.id, login: req.user.login, role: req.user.role, name: req.user.name } });
});

app.get('/api/references', requireAuth, asyncRoute(async (_req, res) => {
  const [categories, statuses, equipment] = await Promise.all([
    pool.query('SELECT id,name FROM request_categories ORDER BY name'),
    pool.query('SELECT id,code,name FROM request_statuses ORDER BY id'),
    pool.query('SELECT id,code,name,area,state,health,next_maintenance AS next FROM equipment ORDER BY code'),
  ]);
  res.json({ categories: categories.rows, statuses: statuses.rows, equipment: equipment.rows });
}));

app.get('/api/requests', requireAuth, asyncRoute(async (_req, res) => {
  const result = await pool.query(`${REQUEST_SELECT} ORDER BY r.created_at DESC, r.id DESC`);
  res.json({ requests: result.rows.map(mapRequest) });
}));
app.post('/api/requests', requireAuth, asyncRoute(async (req, res) => {
  const body = req.body || {};
  const title = cleanString(body.title, 120);
  const description = cleanString(body.description, 1000);
  const reporter = cleanString(body.reporter, 100);
  const area = cleanString(body.area, 100);
  const contact = cleanString(body.contact, 100);
  const categoryId = Number(body.categoryId);
  const equipmentId = body.equipmentId ? Number(body.equipmentId) : null;
  const priority = cleanString(body.priority, 20);
  const statusCode = cleanString(body.status || 'new', 24);
  if (!title || !description || !reporter || !area || !Number.isInteger(categoryId)) {
    return res.status(400).json({ error: 'Не заполнены обязательные поля заявки.' });
  }
  if (![ 'critical', 'high', 'normal', 'low' ].includes(priority)) return res.status(400).json({ error: 'Некорректный приоритет.' });
  const statusResult = await pool.query('SELECT id,name FROM request_statuses WHERE code=$1', [statusCode]);
  if (!statusResult.rows[0]) return res.status(400).json({ error: 'Выбран неизвестный статус.' });
  const inserted = await pool.query(
    `INSERT INTO requests(title,description,category_id,status_id,priority,equipment_id,area,reporter,contact,created_by)
     VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id,request_number`,
    [title, description, categoryId, statusResult.rows[0].id, priority, equipmentId, area, reporter, contact || null, req.user.id],
  );
  await pool.query(
    `INSERT INTO request_history(request_id,user_id,event,details) VALUES($1,$2,'Заявка зарегистрирована','Создана через веб-интерфейс')`,
    [inserted.rows[0].id, req.user.id],
  );
  res.status(201).json({ request: await getRequestByNumber(inserted.rows[0].request_number) });
}));
app.put('/api/requests/:requestNumber', requireAuth, asyncRoute(async (req, res) => {
  const body = req.body || {};
  const title = cleanString(body.title, 120);
  const description = cleanString(body.description, 1000);
  const reporter = cleanString(body.reporter, 100);
  const area = cleanString(body.area, 100);
  const contact = cleanString(body.contact, 100);
  const categoryId = Number(body.categoryId);
  const equipmentId = body.equipmentId ? Number(body.equipmentId) : null;
  const priority = cleanString(body.priority, 20);
  const statusCode = cleanString(body.status, 24);
  if (!title || !description || !reporter || !area || !Number.isInteger(categoryId)) {
    return res.status(400).json({ error: 'Не заполнены обязательные поля заявки.' });
  }
  if (![ 'critical', 'high', 'normal', 'low' ].includes(priority)) return res.status(400).json({ error: 'Некорректный приоритет.' });
  const statusResult = await pool.query('SELECT id,name FROM request_statuses WHERE code=$1', [statusCode]);
  if (!statusResult.rows[0]) return res.status(400).json({ error: 'Выбран неизвестный статус.' });
  const previous = await pool.query(`SELECT r.id,s.code AS status_code FROM requests r JOIN request_statuses s ON s.id=r.status_id WHERE r.request_number=$1`, [req.params.requestNumber]);
  if (!previous.rows[0]) return res.status(404).json({ error: 'Заявка не найдена.' });
  const result = await pool.query(
    `UPDATE requests SET title=$1,description=$2,category_id=$3,status_id=$4,priority=$5,equipment_id=$6,area=$7,reporter=$8,contact=$9,updated_at=now()
     WHERE request_number=$10 RETURNING id`,
    [title,description,categoryId,statusResult.rows[0].id,priority,equipmentId,area,reporter,contact||null,req.params.requestNumber],
  );
  const changedStatus = previous.rows[0].status_code !== statusCode;
  await pool.query(
    `INSERT INTO request_history(request_id,user_id,event,details) VALUES($1,$2,$3,$4)`,
    [result.rows[0].id,req.user.id,changedStatus?`Статус изменён: ${statusResult.rows[0].name}`:'Заявка изменена',changedStatus?'Статус изменён при редактировании заявки':'Обновлены поля заявки'],
  );
  res.json({ request: await getRequestByNumber(req.params.requestNumber) });
}));
app.patch('/api/requests/:requestNumber/status', requireAuth, asyncRoute(async (req, res) => {
  const status = cleanString(req.body?.status, 24);
  const statusResult = await pool.query('SELECT id,name FROM request_statuses WHERE code=$1', [status]);
  if (!statusResult.rows[0]) return res.status(400).json({ error: 'Выбран неизвестный статус.' });
  const update = await pool.query('UPDATE requests SET status_id=$1,updated_at=now() WHERE request_number=$2 RETURNING id', [statusResult.rows[0].id, req.params.requestNumber]);
  if (!update.rows[0]) return res.status(404).json({ error: 'Заявка не найдена.' });
  await pool.query(`INSERT INTO request_history(request_id,user_id,event,details) VALUES($1,$2,$3,$4)`, [update.rows[0].id,req.user.id,`Статус изменён: ${statusResult.rows[0].name}`,'Изменение выполнено через веб-интерфейс']);
  res.json({ request: await getRequestByNumber(req.params.requestNumber) });
}));
app.post('/api/requests/:requestNumber/comments', requireAuth, asyncRoute(async (req, res) => {
  const comment = cleanString(req.body?.comment, 500);
  if (!comment) return res.status(400).json({ error: 'Комментарий не может быть пустым.' });
  const found = await pool.query('SELECT id FROM requests WHERE request_number=$1', [req.params.requestNumber]);
  if (!found.rows[0]) return res.status(404).json({ error: 'Заявка не найдена.' });
  await pool.query('INSERT INTO request_history(request_id,user_id,event,details) VALUES($1,$2,$3,$4)', [found.rows[0].id,req.user.id,'Комментарий диспетчера',comment]);
  await pool.query('UPDATE requests SET updated_at=now() WHERE id=$1', [found.rows[0].id]);
  res.status(201).json({ request: await getRequestByNumber(req.params.requestNumber) });
}));
app.delete('/api/requests/:requestNumber', requireAuth, asyncRoute(async (req, res) => {
  const result = await pool.query('DELETE FROM requests WHERE request_number=$1 RETURNING id', [req.params.requestNumber]);
  if (!result.rows[0]) return res.status(404).json({ error: 'Заявка не найдена.' });
  res.status(204).end();
}));

app.get('/api/admin/data', requireAuth, requireAdmin, asyncRoute(async (_req, res) => {
  const [categories, statuses, users] = await Promise.all([
    pool.query('SELECT id,name FROM request_categories ORDER BY name'),
    pool.query('SELECT id,code,name FROM request_statuses ORDER BY id'),
    pool.query('SELECT id,login,name,role FROM auth.users ORDER BY id'),
  ]);
  res.json({ categories: categories.rows, statuses: statuses.rows, users: users.rows });
}));
app.post('/api/admin/categories', requireAuth, requireAdmin, asyncRoute(async (req, res) => {
  const name = cleanString(req.body?.name, 64);
  if (!name) return res.status(400).json({ error: 'Введите название категории.' });
  const result = await pool.query('INSERT INTO request_categories(name) VALUES($1) RETURNING id,name', [name]);
  res.status(201).json({ category: result.rows[0] });
}));
app.delete('/api/admin/categories/:id', requireAuth, requireAdmin, asyncRoute(async (req, res) => {
  const result = await pool.query('DELETE FROM request_categories WHERE id=$1 RETURNING id', [Number(req.params.id)]);
  if (!result.rows[0]) return res.status(404).json({ error: 'Категория не найдена.' });
  res.status(204).end();
}));
app.post('/api/admin/statuses', requireAuth, requireAdmin, asyncRoute(async (req, res) => {
  const code = cleanString(req.body?.code, 24);
  const name = cleanString(req.body?.name, 64);
  if (!/^[a-z][a-z0-9_]*$/.test(code) || !name) return res.status(400).json({ error: 'Укажите код (латиница, цифры, _) и название статуса.' });
  const result = await pool.query('INSERT INTO request_statuses(code,name) VALUES($1,$2) RETURNING id,code,name', [code,name]);
  res.status(201).json({ status: result.rows[0] });
}));
app.delete('/api/admin/statuses/:id', requireAuth, requireAdmin, asyncRoute(async (req, res) => {
  const result = await pool.query('DELETE FROM request_statuses WHERE id=$1 RETURNING id', [Number(req.params.id)]);
  if (!result.rows[0]) return res.status(404).json({ error: 'Статус не найден.' });
  res.status(204).end();
}));
app.post('/api/admin/users', requireAuth, requireAdmin, asyncRoute(async (req, res) => {
  const login = cleanString(req.body?.login, 40);
  const name = cleanString(req.body?.name, 120);
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const role = req.body?.role;
  if (login.length < 3 || !name || password.length < 8 || !['app_user','app_admin'].includes(role)) {
    return res.status(400).json({ error: 'Проверьте логин (от 3 символов), имя, пароль (от 8 символов) и роль.' });
  }
  const passHash = await bcrypt.hash(password, 10);
  const result = await pool.query('INSERT INTO auth.users(login,role,name,pass_hash) VALUES($1,$2,$3,$4) RETURNING id,login,role,name', [login,role,name,passHash]);
  res.status(201).json({ user: result.rows[0] });
}));
app.post('/api/admin/demo/unique', requireAuth, requireAdmin, asyncRoute(async (_req, res) => {
  const source = await pool.query('SELECT request_number,title,description,category_id,status_id,priority,area,reporter FROM requests ORDER BY id LIMIT 1');
  if (!source.rows[0]) return res.status(400).json({ error: 'Сначала добавьте хотя бы одну заявку.' });
  const row = source.rows[0];
  await pool.query(
    `INSERT INTO requests(request_number,title,description,category_id,status_id,priority,area,reporter)
     VALUES($1,$2,$3,$4,$5,$6,$7,$8)`,
    [row.request_number,row.title,row.description,row.category_id,row.status_id,row.priority,row.area,row.reporter],
  );
  res.json({ message: 'Тестовая запись неожиданно добавлена: ограничение UNIQUE не сработало.' });
}));
app.post('/api/admin/demo/check', requireAuth, requireAdmin, asyncRoute(async (_req, res) => {
  const category = await pool.query('SELECT id FROM request_categories ORDER BY id LIMIT 1');
  const status = await pool.query("SELECT id FROM request_statuses WHERE code='new' LIMIT 1");
  if (!category.rows[0] || !status.rows[0]) return res.status(400).json({ error: 'Не заполнены справочники.' });
  await pool.query(
    `INSERT INTO requests(title,description,category_id,status_id,priority,area,reporter)
     VALUES('Тест CHECK','Демонстрационная некорректная запись',$1,$2,'urgent','Тестовый участок','Тест')`,
    [category.rows[0].id,status.rows[0].id],
  );
  res.json({ message: 'Тестовая запись неожиданно добавлена: ограничение CHECK не сработало.' });
}));
app.post('/api/admin/demo/length', requireAuth, requireAdmin, asyncRoute(async (_req, res) => {
  const category = await pool.query('SELECT id FROM request_categories ORDER BY id LIMIT 1');
  const status = await pool.query("SELECT id FROM request_statuses WHERE code='new' LIMIT 1");
  if (!category.rows[0] || !status.rows[0]) return res.status(400).json({ error: 'Не заполнены справочники.' });
  await pool.query(
    `INSERT INTO requests(title,description,category_id,status_id,priority,area,reporter)
     VALUES($1,'Демонстрационная запись с превышением длины',$2,$3,'normal','Тестовый участок','Тест')`,
    ['x'.repeat(121),category.rows[0].id,status.rows[0].id],
  );
  res.json({ message: 'Тестовая запись неожиданно добавлена: ограничение длины поля не сработало.' });
}));

app.use('/api', (req, res) => res.status(404).json({ error: `Маршрут API не найден: ${req.method} ${req.path}` }));
app.use((error, _req, res, _next) => {
  console.error('API error:', error.code || '', error.message);
  if (error.code === '23505') return res.status(409).json({ error: 'Нарушено ограничение уникальности (UNIQUE): такое значение уже существует.', code: error.code });
  if (error.code === '23514') return res.status(422).json({ error: 'Нарушено ограничение проверки (CHECK): значение не входит в допустимый диапазон.', code: error.code });
  if (error.code === '23503') return res.status(409).json({ error: 'Нарушена ссылочная целостность (FOREIGN KEY). Возможно, запись используется в заявках.', code: error.code });
  if (error.code === '23502') return res.status(400).json({ error: 'Не заполнено обязательное поле NOT NULL.', code: error.code });
  if (error.code === '22P02') return res.status(400).json({ error: 'Некорректный тип или формат значения.', code: error.code });
  if (error.code === '22001') return res.status(400).json({ error: 'Слишком длинное значение поля.', code: error.code });
  res.status(500).json({ error: process.env.NODE_ENV === 'production' ? 'Внутренняя ошибка сервера.' : error.message });
});

app.listen(PORT, () => console.log(`ПромСигнал API запущен: http://localhost:${PORT}`));
