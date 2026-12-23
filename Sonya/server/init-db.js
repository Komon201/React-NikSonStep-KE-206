import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { pool } from './db.js';

try {
  const schemaPath = fileURLToPath(new URL('./schema.sql', import.meta.url));
  const sql = await readFile(schemaPath, 'utf8');
  await pool.query(sql);
  console.log('Схема PostgreSQL успешно создана.');
} catch (error) {
  console.error('Не удалось создать схему БД:', error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
