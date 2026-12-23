import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { pool } from './db.js';

const categories = [
  'Неисправность оборудования',
  'Аварийная ситуация',
  'Электроснабжение',
  'Снабжение и материалы',
  'Охрана труда',
  'Другое',
];
const statuses = [
  ['new', 'Новая'],
  ['accepted', 'Принята'],
  ['in_progress', 'В работе'],
  ['done', 'Выполнена'],
];
const equipment = [
  ['EQ-014', 'Токарный станок 16К20', 'Механический цех', 'Работает', 94, '22.12.2026'],
  ['EQ-021', 'Компрессор К-350', 'Компрессорная', 'Требует внимания', 61, '18.12.2026'],
  ['EQ-008', 'Печь термическая ТП-4', 'Цех термообработки', 'Остановлен', 18, '17.12.2026'],
  ['EQ-032', 'Конвейерная линия ЛК-2', 'Сборочный участок', 'Работает', 88, '24.12.2026'],
  ['EQ-017', 'Насосная станция НС-1', 'Участок водоснабжения', 'Работает', 97, '29.12.2026'],
  ['EQ-026', 'Вентиляционная установка ВУ-6', 'Литейный цех', 'Требует внимания', 54, '19.12.2026'],
];

async function getId(client, table, column, value) {
  const result = await client.query(`SELECT id FROM ${table} WHERE ${column} = $1`, [value]);
  return result.rows[0]?.id;
}

const client = await pool.connect();
try {
  await client.query('BEGIN');
  for (const name of categories) {
    await client.query('INSERT INTO request_categories(name) VALUES($1) ON CONFLICT(name) DO NOTHING', [name]);
  }
  for (const [code, name] of statuses) {
    await client.query('INSERT INTO request_statuses(code, name) VALUES($1, $2) ON CONFLICT(code) DO NOTHING', [code, name]);
  }
  for (const [code, name, area, state, health, next] of equipment) {
    await client.query(
      `INSERT INTO equipment(code, name, area, state, health, next_maintenance)
       VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(code) DO NOTHING`,
      [code, name, area, state, health, next],
    );
  }

  const operatorHash = await bcrypt.hash('P7!mQ4xL9#vR2kT6zN', 12);
  const adminHash = await bcrypt.hash('A3@kN8wD5!pX7rM2qV', 12);
  await client.query(
    `INSERT INTO auth.users(login, role, name, pass_hash) VALUES
      ('operator', 'app_user', 'Алексей Морозов', $1),
      ('admin', 'app_admin', 'Администратор системы', $2)
     ON CONFLICT(login) DO UPDATE SET
       role = EXCLUDED.role,
       name = EXCLUDED.name,
       pass_hash = EXCLUDED.pass_hash`,
    [operatorHash, adminHash],
  );

  const requestCount = await client.query('SELECT count(*)::int AS count FROM requests');
  if (requestCount.rows[0].count === 0) {
    const operatorId = await getId(client, 'auth.users', 'login', 'operator');
    const initial = [
      { number: 'PS-0248', title: 'Перегрев подшипника приводного узла', description: 'Температура корпуса подшипника выше нормы, появился посторонний шум. Оборудование остановлено.', category: 'Неисправность оборудования', status: 'new', priority: 'critical', equipment: 'EQ-008', area: 'Цех термообработки', reporter: 'Алексей Морозов', contact: 'Смена №2, пост 4', age: '2 hours' },
      { number: 'PS-0247', title: 'Падение давления в пневмосети', description: 'Давление в магистрали упало до 4,2 бар. Требуется проверить соединения и состояние фильтра.', category: 'Неисправность оборудования', status: 'in_progress', priority: 'high', equipment: 'EQ-021', area: 'Компрессорная', reporter: 'Ирина Волкова', contact: 'Смена №1, пост 2', age: '3 hours' },
      { number: 'PS-0246', title: 'Не работает освещение на участке', description: 'Не включается часть светильников над рабочими местами 12–16.', category: 'Электроснабжение', status: 'accepted', priority: 'normal', equipment: null, area: 'Сборочный участок', reporter: 'Дмитрий Егоров', contact: 'Смена №2, пост 1', age: '5 hours' },
      { number: 'PS-0245', title: 'Утечка технической воды', description: 'Обнаружена течь на фланцевом соединении. Участок ограждён, протечка устранена.', category: 'Аварийная ситуация', status: 'done', priority: 'high', equipment: 'EQ-017', area: 'Участок водоснабжения', reporter: 'Сергей Климов', contact: 'Смена №1, пост 5', age: '1 day' },
      { number: 'PS-0244', title: 'Повышенная вибрация вентилятора', description: 'При работе вентилятора появилась повышенная вибрация. Просьба проверить крепления и балансировку.', category: 'Неисправность оборудования', status: 'in_progress', priority: 'normal', equipment: 'EQ-026', area: 'Литейный цех', reporter: 'Мария Белова', contact: 'Смена №2, пост 3', age: '1 day' },
      { number: 'PS-0243', title: 'Отсутствуют крепёжные элементы', description: 'Заканчиваются болты М12 и шайбы. Для продолжения сборки нужен запас на смену.', category: 'Снабжение и материалы', status: 'accepted', priority: 'low', equipment: 'EQ-032', area: 'Сборочный участок', reporter: 'Павел Соколов', contact: 'Смена №1, пост 7', age: '2 days' },
    ];
    for (const item of initial) {
      const categoryId = await getId(client, 'request_categories', 'name', item.category);
      const statusId = await getId(client, 'request_statuses', 'code', item.status);
      const equipmentId = item.equipment ? await getId(client, 'equipment', 'code', item.equipment) : null;
      const inserted = await client.query(
        `INSERT INTO requests(request_number,title,description,category_id,status_id,priority,equipment_id,area,reporter,contact,created_by,created_at,updated_at)
         VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,now()-$12::interval,now()-$12::interval) RETURNING id, created_at`,
        [item.number,item.title,item.description,categoryId,statusId,item.priority,equipmentId,item.area,item.reporter,item.contact,operatorId,item.age],
      );
      await client.query(
        `INSERT INTO request_history(request_id,user_id,event,details,created_at)
         VALUES($1,$2,'Заявка зарегистрирована','Создана через веб-интерфейс',$3)`,
        [inserted.rows[0].id, operatorId, inserted.rows[0].created_at],
      );
      if (item.status !== 'new') {
        const details = item.status === 'done' ? 'Работы завершены' : 'Передана ответственному специалисту';
        await client.query(
          `INSERT INTO request_history(request_id,user_id,event,details,created_at)
           VALUES($1,$2,$3,$4,$5::timestamptz + interval '15 minutes')`,
          [inserted.rows[0].id, operatorId, item.status === 'done' ? 'Работы завершены' : `Статус изменён: ${statuses.find(s=>s[0]===item.status)[1]}`, details, inserted.rows[0].created_at],
        );
      }
    }
  }
  await client.query("SELECT setval('request_number_seq', GREATEST((SELECT COALESCE(max(substring(request_number from 4)::integer), 249) FROM requests), 249))");
  await client.query('COMMIT');
  console.log('Начальные данные добавлены.');
  console.log('Оператор: operator / P7!mQ4xL9#vR2kT6zN');
  console.log('Администратор: admin / A3@kN8wD5!pX7rM2qV');
} catch (error) {
  await client.query('ROLLBACK');
  console.error('Ошибка заполнения БД:', error.message);
  process.exitCode = 1;
} finally {
  client.release();
  await pool.end();
}
