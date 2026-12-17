import {strict as assert} from 'node:assert'
import {execFileSync} from 'node:child_process'
import {once} from 'node:events'
import {readdirSync,copyFileSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {fresh,start} from './fixture.mjs'
import {schemas,forms,profileFields,validate,names} from '../public/schema.js'
import {copy} from '../public/copy.js'
const conf={...fresh(),NODE_ENV:'production',SITE_URL:'https://qa.example.org/'}
const origin='https://qa.example.org'
const {url,child}=await start(conf)
let cookie=''
const headers={'Content-Type':'application/json; charset=utf-8',origin}
async function post(path,body,status=200,opts={}){
 const r=await fetch(url+'/api/'+path,{method:'POST',headers:{...headers,cookie,...opts},body:typeof body==='string'?body:JSON.stringify(body)})
 assert.equal(r.status,status,path)
 if(r.headers.has('set-cookie')){
  const set=r.headers.get('set-cookie')
  for(const attr of ['HttpOnly','Secure','SameSite=Strict'])assert.ok(set.includes(attr))
  cookie=set.split(';')[0]
 }
 return r.json()
}
const site=async()=> (await (await fetch(url+'/api/site')).json())
const manage=async()=> (await (await fetch(url+'/api/manage',{headers:{cookie}})).json())
const make=fields=>Object.fromEntries(Object.entries(fields).map(([k,t])=>[k,
 Array.isArray(t)?t[0]:t==='yes'?true:t==='check'?false:t==='date'?'2028-04-20':t==='email'?'qa@example.org':t==='area'||t===1?'QA':'']))
try{
 const initial=await site()
 assert.equal(initial.preview,false)
 assert.ok(initial.items.every(row=>row.kind==='Domains'))
 assert.ok((await (await fetch(url+'/sitemap.xml')).text()).includes(origin+'/team'))
 assert.equal((await fetch(url+'/admin')).headers.get('x-robots-tag'),'noindex, nofollow')
 for(const path of ['.env','private/elite.sqlite','server.mjs','unknown'])assert.equal((await fetch(url+'/'+path)).status,404)
 await post('submit',{kind:'Applications',data:make(forms.Applications)},409)
 await post('login',{},403,{origin:'https://other.example.org'})
 await post('login','{',400)
 await post('submit','a'.repeat(33000),413)
 await post('login',{user:'admin',password:conf.ADMIN_PASSWORD})
 for(const [kind,fields] of Object.entries({...schemas,...forms,Profile:profileFields})){
  const data=make(fields)
  assert.equal(validate(fields,data),undefined,kind)
  for(const [k,t] of Object.entries(fields)){
   if(t===1||Array.isArray(t)||['area','yes','email','date'].includes(t))assert.ok(validate(fields,{...data,[k]:''}),kind+' '+k)
  }
 }
 const bad=make(schemas.Opportunities)
 for(const values of [{Deadline:'2028-02-31'},{Opens:'2028-05-01'},{'Official source':'http://example.org'},{Domain:'missing'}])
  await post('save',{kind:'Opportunities',data:{...bad,...values}},400)
 for(const [kind,fields] of Object.entries(schemas)){
  const data=kind.startsWith('Page ')?{...copy[kind.slice(5)]}:make(fields)
  if(kind==='Domains')data.Name='Robotics QA'
  if(['Members','Opportunities','Projects','Achievements'].includes(kind))await post('save',{kind,data,visible:true},400)
  if(kind==='Members')data['Profile consent']=true
  if(kind==='Opportunities')data['Official source']='https://example.org'
  if(kind==='Projects')data['Media approved']=true
  if(kind==='Achievements'){data.Verified=true;data.Evidence='https://example.org'}
  await post('save',{kind,data,visible:true})
  const row=(await manage()).items.filter(i=>i.kind===kind).at(-1)
  const id=row.id
  assert.equal((await site()).items.some(i=>i.id===id),kind!=='Participation')
  if(kind==='Members'){
   await post('save',{id,kind,data:{...data,Sample:true},visible:true})
   assert.ok(!(await site()).items.some(i=>i.id===id))
   await post('save',{kind:'Settings',visible:true,data:{'Show sample cards':true}})
   assert.ok((await site()).items.some(i=>i.id===id&&i.data.Sample))
   await post('save',{kind:'Settings',visible:true,data:{'Show sample cards':false}})
   assert.ok(!(await site()).items.some(i=>i.id===id))
   const settings=(await manage()).items.find(i=>i.kind==='Settings')
   await post('delete',{kind:'Settings',id:settings.id})
  }
  const k=Object.keys(fields).find(k=>fields[k]===1||fields[k]==='area'||k==='Apply by')
  data[k]='Updated QA'
  await post('save',{id,kind,data,visible:true})
  assert.equal((await manage()).items.find(i=>i.id===id).data[k],data[k])
  if(kind==='Members'){
   const domain=initial.items.find(i=>i.data.Name===names[0])
   await post('delete',{kind:'Domains',id:domain.id},409)
   for(const Name of ['Renamed QA',names[0]]){
    await post('save',{...domain,data:{...domain.data,Name}})
    assert.equal((await manage()).items.find(i=>i.id===id).data.Domain,Name)
   }
   await post('issue',{kind,id})
   await post('save',{id,kind,data:{...data,Sample:true}},409)
  }
  await post('delete',{id,kind})
  await post('delete',{id,kind},404)
  await post('save',{id,kind,data,visible:true},404)
  assert.ok(!(await manage()).items.some(i=>i.id===id))
 }
 assert.equal((await manage()).employees.length,0)
 await post('review',{id:999,status:'Received',notes:''},404)
 for(let i=0;i<12;i++)await post('member/login',{employee:'test',password:'wrong'},401)
 await post('member/login',{employee:'test',password:'wrong'},429)
 const before=(await manage()).audit.length
 execFileSync(process.execPath,['server.mjs','backup'],{env:{...process.env,...conf}})
 const backup=conf.DATA_DIR+'/'+readdirSync(conf.DATA_DIR).find(x=>x.startsWith('backup-'))
 const db=new DatabaseSync(backup,{readOnly:true})
 assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok')
 assert.equal(db.prepare('PRAGMA foreign_key_check').all().length,0)
 assert.equal(db.prepare('SELECT count(*) AS n FROM audit').get().n,before)
 db.close()
 const restored={...conf,DATA_DIR:fresh().DATA_DIR}
 copyFileSync(backup,restored.DATA_DIR+'/elite.sqlite')
 const other=await start(restored)
 try{
  assert.equal((await fetch(other.url+'/api/manage',{headers:{cookie}})).status,403)
  assert.deepEqual(await (await fetch(other.url+'/api/site')).json(),await site())
 }finally{other.child.kill()}
 console.log('PASS production config, validation, all content CRUD, consent, domains, rate limits, database integrity, backup and restore')
}finally{const closed=once(child,'close');child.kill();await closed}
