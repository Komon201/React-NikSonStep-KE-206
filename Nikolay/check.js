import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const accounts=Object.fromEntries(readFileSync('accounts.local','utf8').trim().split('\n').map(line=>line.split(' ')))
let cookie=''
async function request(path,status,method='GET',body){
 const res=await fetch('http://127.0.0.1:3000'+path,{method,redirect:'manual',headers:{cookie,'Content-Type':'application/json','X-Shift':'1'},body:JSON.stringify(body)})
 console.log(method,path,res.status)
 assert.equal(res.status,status)
 if(res.headers.has('set-cookie')) cookie=res.headers.get('set-cookie').split(';')[0]
 if(res.headers.get('content-type')?.includes('application/json'))return res.json()
}
await request('/',302)
await request('/api/login',401,'POST',{login:'operator',password:'incorrect'})
for(const login of ['operator','admin']){
 const admin=login==='admin'
 await request('/api/login',200,'POST',{login,password:accounts[login]})
 await request('/admin',admin?200:403)
 await request('/api/users',admin?200:403)
 const {areas}=await request('/api/reports',200)
 const report={area_id:areas[0].id,code:'test'+Date.now(),transcript:'Проверка'}
 if(admin){
  await request('/api/reports',200,'POST',report)
  const row=(await request('/api/reports',200)).reports.find(r=>r.code===report.code)
  try {
   await request('/api/reports',400,'POST',report)
   await request('/api/reports/'+row.id,400,'PUT',{...row,transcript:'abc'})
   await request('/api/reports/'+row.id,200,'PUT',{...row,note:'Готово'})
  }finally{await request('/api/reports/'+row.id,200,'DELETE',{})}
 }
 await request('/api/logout',200,'POST',{})
 await request('/api/me',401)
}

