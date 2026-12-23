import express from 'express'
import session from 'express-session'
import pgStore from 'connect-pg-simple'
import { rateLimit } from 'express-rate-limit'
import pg from 'pg'
import { verify, hash } from './password.js'

const app = express()
const pool = new pg.Pool({connectionString:process.env.DATABASE_URL})
const Store = pgStore(session)
const dummy = await hash('unused')
app.use(express.static('dist',{index:false}))
app.use(express.json({limit:'16kb'}))
app.use(session({
  store:new Store({pool,schemaName:'auth'}),
  name:'shift.sid', secret:process.env.SESSION_SECRET,
  resave:false, saveUninitialized:false,
  cookie:{httpOnly:true,sameSite:'strict',maxAge:8*3600000}
}))
app.use(async (req,res,next)=>{
  res.set('Cache-Control','no-store')
  if (req.method !== 'GET' && (!req.is('application/json') || req.get('X-Shift') !== '1'))
    return res.sendStatus(403)
  if(req.session.uid){
    req.user = (await pool.query('SELECT id,login,name,role FROM auth.users WHERE id=$1',[req.session.uid])).rows[0]
  }
  next()
})
app.post('/api/login',rateLimit({windowMs:600000,limit:10,skipSuccessfulRequests:true,
  message:{error:'Слишком много попыток. Повторите через 10 минут.'}}),async(req,res,next)=>{
  const {login,password}=req.body ?? {}
  if(typeof login!=='string'||typeof password!=='string'||!login.trim()||!password)
    return res.status(400).json({error:'Введите логин и пароль'})
  const {rows:[account]}=await pool.query('SELECT id,login,name,role,pass_hash FROM auth.users WHERE login=$1',[login.trim()])
  if(!await verify(password,account?.pass_hash ?? dummy)||!account)
    return res.status(401).json({error:'Неверный логин или пароль'})
  req.session.regenerate(err=>{
    if(err) return next(err)
    req.session.uid=account.id
    res.json({id:account.id,name:account.name,role:account.role,login:account.login})
  })
})
app.post('/api/logout',(req,res,next)=>req.session.destroy(err=>{
  if(err) return next(err)
  res.clearCookie('shift.sid').json(null)
}))
app.use('/api',(req,res,next)=>req.user ? next() : res.status(401).json({error:'Войдите снова'}))
app.get('/api/me',(req,res)=>res.json(req.user))
app.get('/api/users',async(req,res)=>{
  if(req.user.role!=='app_admin') return res.status(403).json({error:'Доступ запрещён'})
  res.json((await pool.query('SELECT login,name,role FROM auth.users ORDER BY id')).rows)
})
app.get('/api/reports',async(req,res)=>{
  const query=async(sql,args=[]) => (await pool.query(sql,args)).rows
  res.json({
    areas:await query('SELECT * FROM areas ORDER BY id'),
    statuses:await query('SELECT * FROM statuses ORDER BY id'),
    reports:await query('SELECT r.*,u.name FROM reports r JOIN auth.users u ON u.id=r.author_id WHERE $1 OR author_id=$2 ORDER BY r.id DESC',[req.user.role==='app_admin',req.user.id])
  })
})
app.post('/api/reports',async(req,res)=>{
  const {code,area_id,transcript}=req.body
  await pool.query('INSERT INTO reports(code,area_id,transcript,author_id) VALUES($1,$2,$3,$4)',[code,area_id,transcript,req.user.id])
  res.json(null)
})
app.put('/api/reports/:id',async(req,res)=>{
  const {code,area_id,transcript,status_id,note}=req.body
  const admin=req.user.role==='app_admin'
  const result=await pool.query(`UPDATE reports SET code=$1,area_id=$2,transcript=$3,
    status_id=CASE WHEN $4 THEN $5 ELSE status_id END,note=CASE WHEN $4 THEN $6 ELSE note END
    WHERE id=$7 AND ($4 OR author_id=$8)`,[code,area_id,transcript,admin,status_id,note,req.params.id,req.user.id])
  res.status(result.rowCount?200:404).json(result.rowCount?null:{error:'Заявка недоступна'})
})
app.delete('/api/reports/:id',async(req,res)=>{
  if(req.user.role!=='app_admin') return res.status(403).json({error:'Доступ запрещён'})
  await pool.query('DELETE FROM reports WHERE id=$1',[req.params.id])
  res.json(null)
})
app.get(['/','/admin','/login'],(req,res)=>{
  if(!req.user && req.path!=='/login') return res.redirect('/login')
  if(req.user && req.path==='/login') return res.redirect('/')
  if(req.path==='/admin' && req.user.role!=='app_admin') res.status(403)
  res.sendFile('dist/index.html',{root:process.cwd()})
})
app.use((err,req,res,_next)=>{
  const errors={'23505':'Такой номер уже существует','23514':'Проверьте номер и описание (минимум 5 символов)','22001':'Номер длиннее 24 символов','23503':'Неизвестный участок или статус'}
  res.status(errors[err.code]?400:500).json({error:errors[err.code]||'Ошибка сервера'})
})
app.listen(3000,'127.0.0.1',()=>console.log('http://localhost:3000'))

