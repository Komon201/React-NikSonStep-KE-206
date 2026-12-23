import pg from 'pg'
import { randomBytes } from 'node:crypto'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { hash } from './password.js'

const secret = () => randomBytes(32).toString('hex')
const password = secret()
const connect = async database => {
  const client = new pg.Client({host:'127.0.0.1', user:'postgres', database})
  await client.connect()
  return client
}
if (existsSync('.env') || existsSync('accounts.local')) throw Error('Настройки уже существуют')
const root = await connect('postgres')
if ((await root.query("SELECT FROM pg_database WHERE datname='project_web'")).rowCount) throw Error('База уже существует')
await root.query("CREATE ROLE shift_api LOGIN PASSWORD '" + password + "'")
await root.query('CREATE DATABASE project_web')
await root.end()
const db = await connect('project_web')
await db.query('BEGIN')
await db.query(readFileSync('schema.sql','utf8'))
let accounts = ''
for (const [login,role,name] of [['operator','app_user','Иван Петров'],['admin','app_admin','Анна Орлова']]) {
  const pass = randomBytes(12).toString('base64url')
  await db.query('INSERT INTO auth.users(login,role,name,pass_hash) VALUES($1,$2,$3,$4)',[login,role,name,await hash(pass)])
  accounts += login + ' ' + pass + '\n'
}
writeFileSync('.env','DATABASE_URL=postgres://shift_api:'+password+'@127.0.0.1/project_web\nSESSION_SECRET='+secret()+'\n',{flag:'wx'})
writeFileSync('accounts.local',accounts,{flag:'wx'})
await db.query('COMMIT')
await db.end()
