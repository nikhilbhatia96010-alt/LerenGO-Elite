import {randomBytes,scryptSync,timingSafeEqual,createHmac} from 'node:crypto'
import {readFileSync,existsSync} from 'node:fs'
import {schemas,forms,validate,reviews,profileFields,names,domains,syncDomains} from './public/schema.js'
import {seed} from './seed.mjs'
const token=()=>randomBytes(24).toString('hex')
export function application(db,prod,owner,sessionSecret,template){
db.exec(`PRAGMA busy_timeout=3000;
PRAGMA journal_mode=${sessionSecret?'DELETE':'WAL'};
PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS employees(
 employee TEXT PRIMARY KEY, member INTEGER NOT NULL UNIQUE REFERENCES content(id) ON DELETE CASCADE,
 source INTEGER UNIQUE REFERENCES inbox(id) ON DELETE SET NULL, salt TEXT NOT NULL, digest BLOB NOT NULL,
 expires INTEGER NOT NULL, enabled INTEGER DEFAULT 1, created TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS content(id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT, payload TEXT, visible INTEGER);
CREATE TABLE IF NOT EXISTS inbox(id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT, payload TEXT, created TEXT, status TEXT, notes TEXT);
CREATE TABLE IF NOT EXISTS audit(time TEXT, role TEXT, action TEXT, record INTEGER);`)

const all=(sql,...params)=>db.prepare(sql).all(...params)
const run=(sql,...params)=>db.prepare(sql).run(...params)
if(!all('SELECT id FROM content LIMIT 1').length&&!prod)seed((k,d)=>run('INSERT INTO content(kind,payload,visible) VALUES(?,?,1)',k,JSON.stringify(d)))
if(!all("SELECT id FROM content WHERE kind='Domains'").length){
 for(const [Name,Description] of domains)run("INSERT INTO content(kind,payload,visible) VALUES('Domains',?,1)",JSON.stringify({Name,Description}))
}
function refreshDomains(){syncDomains(all("SELECT kind,payload FROM content WHERE kind='Domains' ORDER BY id").map(r=>({kind:r.kind,data:JSON.parse(r.payload)})))}
refreshDomains()
const sessions=new Map(),attempts=new Map()
const fingerprint=value=>sessionSecret&&value?createHmac('sha256',sessionSecret).update(value).digest('hex'):value
function prune(){
 for(const map of [sessions,attempts])for(const [k,v] of map)if(v.until<=Date.now())map.delete(k)
}
const serialize=()=>JSON.stringify([[...sessions],[...attempts]])
if(sessionSecret){
 db.exec('CREATE TABLE IF NOT EXISTS runtime(id INTEGER PRIMARY KEY, payload TEXT)')
 const state=all('SELECT payload FROM runtime WHERE id=1')[0]
 if(state){
  const [active,rates]=JSON.parse(state.payload)
  for(const [k,v] of active)sessions.set(k,v)
  for(const [k,v] of rates)attempts.set(k,v)
 }
 prune()
}else setInterval(prune,60000).unref()
const initial=serialize()
const changes=()=>all('SELECT total_changes() AS count')[0].count
const baseline=changes()
function dirty(){
 const state=serialize()
 if(state!==initial)run('INSERT OR REPLACE INTO runtime VALUES(1,?)',state)
 return changes()!==baseline
}
const verify=(row,pw)=>typeof pw==='string'&&pw.length<=256&&timingSafeEqual(scryptSync(pw,row.salt,32),row.digest)
function revoke(employee){
 for(const [key,s] of sessions)if(s.employee===employee)sessions.delete(key)
}
function temporary(){
 const password=randomBytes(18).toString('base64url'),salt=token()
 return {password,salt,digest:scryptSync(password,salt,32),expires:Date.now()+86400000}
}
const routes=['','about','domains','opportunities','team','achievements','projects','join','organisers','news','contact','policies','admin','member']
const mime={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css',woff2:'font/woff2',png:'image/png',webp:'image/webp',txt:'text/plain'}
const clean=(fields,body)=>Object.fromEntries(Object.entries(fields).map(([k,t])=>[k,['yes','check'].includes(t)?body[k]===true:typeof body[k]==='string'?body[k].trim():'']))
const now=()=>new Date().toISOString()
async function handle(req,res,origin,rawBody){
 res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' https: data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'")
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Referrer-Policy','no-referrer')
 res.setHeader('Cache-Control','no-store')
 const send=(data,status=200,type='application/json')=>{res.writeHead(status,{'Content-Type':type});res.end(type==='application/json'?JSON.stringify(data):data)}
 const fail=(msg='Access denied',code=403)=>send({error:msg},code)
 try{
 let path
 try{path=new URL(req.url,origin).pathname.slice(1)}catch{return fail('Invalid URL',400)}
 if(!path.startsWith('api/')&&!['GET','HEAD'].includes(req.method))return fail('Method not allowed',405)
 if(!path.startsWith('api/')){
 if(path==='sitemap.xml')return send('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+routes.slice(0,-2).map(r=>'<url><loc>'+origin+'/'+r+'</loc></url>').join('')+'</urlset>',200,'application/xml')
 if(path==='robots.txt')return send('User-agent: *\nDisallow: /admin\nDisallow: /api/\nSitemap: '+origin+'/sitemap.xml',200,'text/plain')
 if(routes.includes(path)){
 const portal=path==='admin'||path==='member'
 if(portal)res.setHeader('X-Robots-Tag','noindex, nofollow')
 const title=path?path[0].toUpperCase()+path.slice(1):'Represent. Compete. Excel.'
 const source=template?.html??readFileSync('public/index.html','utf8')
 const modules=portal?['portal']:['experience',...(!path?['intro']:[])]
 const hints=modules.map(name=>'<link rel="modulepreload" href="@assets/'+name+'.js">')
 if(!portal){
  hints.push('<link rel="preload" href="/api/site" as="fetch" crossorigin>')
  hints.push('<link rel="modulepreload" href="@assets/three.core.js" fetchpriority="low">')
  // Public page shells contain no session data. Every API read stays uncached.
  if(template)res.setHeader('Cache-Control','public, max-age=0, s-maxage=600')
 }
 let html=source.replace('@preload',hints.join('')).replaceAll('@assets',template?.prefix??'').replaceAll('@title',title).replaceAll('@site',origin)
 // Only an initial rendering hint. All permissions are still checked on every API call.
 if(portal&&!/(?:^|;\s*)elite_session=/.test(req.headers.cookie||'')){
  html=html.replace('<main ','<main data-anonymous ')
 }
 return send(html,200,mime.html)}
 if(path==='index.html'){res.writeHead(302,{Location:'/'});return res.end()}
 if(!/^[a-zA-Z0-9.-]+$/.test(path)||!Object.hasOwn(mime,path.split('.').pop())||!existsSync('public/'+path))return fail('Not found',404)
 res.setHeader('Cache-Control',/\.(js|css)$/.test(path)?'no-cache':'public,max-age=3600')
 return send(readFileSync('public/'+path),200,mime[path.split('.').pop()])
 }
 const memberRoute=path.startsWith('api/member/')
 // A browser switching to a member account must lose its admin session.
 const cookieName='elite_session'
 const sid=fingerprint(req.headers.cookie?.split(/; */).find(x=>x.startsWith(cookieName+'='))?.slice(cookieName.length+1))
 const session=sessions.get(sid)
 const role=session?.until>Date.now()?session.role:null,admin=role==='admin'&&!memberRoute
 const account=role==='member'&&memberRoute?all('SELECT * FROM employees WHERE employee=? AND enabled=1',session.employee)[0]:null
 const cookie=(value,age)=>res.setHeader('Set-Cookie',cookieName+'='+value+'; HttpOnly; SameSite=Strict; Path=/; Max-Age='+age+(prod?'; Secure':''))
 function signin(employee){
 sessions.delete(sid)
 const value=token()
 sessions.set(fingerprint(value),{role:employee?'member':'admin',employee,until:Date.now()+3600000})
 cookie(value,3600)
 }
 const audit=(action,id=0)=>run('INSERT INTO audit VALUES(?,?,?,?)',now(),role||'guest',action,id)
 const settings=()=>JSON.parse(all("SELECT payload FROM content WHERE kind='Settings' AND visible=1 LIMIT 1")[0]?.payload||'{}')
 const showSamples=settings()['Show sample cards']??!prod
 const content=internal=>all(internal?'SELECT * FROM content ORDER BY id':`SELECT id,kind,visible,
 CASE WHEN kind='Members' AND json_extract(payload,'$."Photo URL"') LIKE 'data:%'
 THEN json_set(payload,'$."Photo URL"','/api/photo/'||id) ELSE payload END AS payload
 FROM content WHERE visible=1 AND kind!='Participation' ORDER BY id`).flatMap(({id,kind,payload,visible})=>{
 const data=JSON.parse(payload)
 if(!internal&&data.Sample){
  if(!showSamples)return []
  // A sample does not confer permission to expose contact details or a portrait.
  if(prod&&kind==='Members'&&!data['Profile consent']){
   for(const field of ['Photo URL','Portfolio URL','WhatsApp'])delete data[field]
  }
 }
 return [{id,kind,data,visible:!!visible}]
 })
 if(req.method==='GET'){
 if(/^api\/photo\/\d+$/.test(path)){
 const row=all("SELECT payload FROM content WHERE kind='Members' AND visible=1 AND id=?",Number(path.slice(10)))[0]
 const data=row&&JSON.parse(row.payload),photo=data?.['Photo URL']
 if(!photo?.startsWith('data:image/webp;base64,')||data.Sample&&(!showSamples||prod&&!data['Profile consent']))return fail('Photo unavailable',404)
 return send(Buffer.from(photo.split(',')[1],'base64'),200,'image/webp')
 }
 if(path==='api/site')return send({items:content(false),preview:!prod})
 if(path==='api/manage'&&admin)return send({preview:!prod,remaining:session.until-Date.now(),until:session.until,role,items:content(true),employees:all('SELECT employee,member,source,enabled,expires,created FROM employees ORDER BY created DESC'),inbox:all('SELECT * FROM inbox ORDER BY id DESC').map(x=>({...x,data:JSON.parse(x.payload),payload:undefined})),audit:all('SELECT * FROM audit ORDER BY rowid DESC LIMIT 100')})
 if(path==='api/member/me'&&account){
 if(account.expires)return account.expires>Date.now()?send({remaining:Math.min(account.expires,session.until)-Date.now(),until:session.until,employee:account.employee,reset:true}):fail('Request a new temporary password.',401)
 const row=all("SELECT payload,visible FROM content WHERE kind='Members' AND id=?",account.member)[0]
 return send({remaining:session.until-Date.now(),until:session.until,employee:account.employee,profile:JSON.parse(row.payload),visible:!!row.visible})
 }
 return fail()
 }
 if(req.method!=='POST'||req.headers.origin!==origin||req.headers['content-type']?.split(';')[0].trim().toLowerCase()!=='application/json')return fail()
 const key=fingerprint((prod?req.headers['x-real-ip']||req.socket.remoteAddress:req.socket.remoteAddress)+path)
 if(['api/login','api/submit','api/member/login','api/member/password'].includes(path)){
 let rate=attempts.get(key)
 if(!rate||rate.until<Date.now())attempts.set(key,rate={count:0,until:Date.now()+600000})
 if(rate.count>=12)return fail('Please wait ten minutes before trying again.',429)
 rate.count++
 }
 let raw=rawBody??''
 const limit=admin&&path==='api/save'||account&&path==='api/member/profile'?280000:32000
 if(rawBody===undefined)req.setEncoding('utf8')
 if(rawBody===undefined)for await(const chunk of req){raw+=chunk;if(raw.length>limit)return fail('Submission too long',413)}
 if(raw.length>limit)return fail('Submission too long',413)
 // A logout, suspension or reset may have occurred while receiving the body.
 if(session&&(sessions.get(sid)!==session||session.until<=Date.now()))return fail('Session expired',401)
 let body
 try{body=JSON.parse(raw)}catch{return fail('Invalid JSON',400)}
 if(!body||typeof body!=='object'||Array.isArray(body))return fail('Expected an object',400)
 const {kind,id,data={},visible,status,notes,trap,password,user,employee='',current,action}=body
 if(!data||typeof data!=='object'||Array.isArray(data)||typeof employee!=='string'||
 (kind!==undefined&&typeof kind!=='string')||(visible!==undefined&&typeof visible!=='boolean')||
 (id!==undefined&&(!Number.isSafeInteger(id)||id<1))||
 (data['Photo URL']!==undefined&&typeof data['Photo URL']!=='string'))return fail('Invalid fields',400)
 if((admin&&path==='api/save'&&kind==='Members'||account&&path==='api/member/profile')&&data['Photo URL']?.startsWith('data:')){
 const image=Buffer.from(data['Photo URL'].split(',')[1]||'','base64')
 if(image.length<30||image.toString('latin1',0,4)!=='RIFF'||image.readUInt32LE(4)!==image.length-8||
 image.toString('latin1',8,15)!=='WEBPVP8'||image.toString('base64')!==data['Photo URL'].split(',')[1])return fail('Invalid photo.',400)
 }
 if(path==='api/login'||path==='api/member/login'){
 const login=memberRoute?all('SELECT * FROM employees WHERE employee=?',employee.trim().toUpperCase())[0]:owner
 if(!verify(login||owner,password)||!login||(memberRoute?(!login.enabled||login.expires&&login.expires<=Date.now()):user!=='admin'))return fail('Check your login details or request a new password.',401)
 signin(login.employee)
 attempts.delete(key)
 audit(memberRoute?'Member login':'Admin login',login.member)
 return send({ok:true})
 }
 if(path==='api/logout'||path==='api/member/logout'){sessions.delete(sid);cookie('',0);return send({ok:true})}
 if(memberRoute){
 if(!account||account.expires&&account.expires<=Date.now())return fail()
 if(path==='api/member/password'){
 if(!verify(account,current))return fail('Current password is incorrect.',401)
 if(typeof password!=='string'||password.trim().length<12||password.length>128||password===current||password!==password.trim())return fail('Choose a different password with 12–128 characters and no outside spaces.',400)
 const salt=token()
 run('UPDATE employees SET salt=?,digest=?,expires=0 WHERE employee=?',salt,scryptSync(password,salt,32),account.employee)
 revoke(account.employee);signin(account.employee);audit('Password changed',account.member)
 return send({ok:true})
 }
 if(path!=='api/member/profile'||account.expires||id!==undefined||Object.keys(data).some(k=>!Object.hasOwn(profileFields,k)))return fail()
 const changes=clean(profileFields,data),err=validate(profileFields,changes)
 if(err)return fail(err,400)
 const row=all("SELECT payload FROM content WHERE kind='Members' AND id=?",account.member)[0]
 run('UPDATE content SET payload=?,visible=0 WHERE id=?',JSON.stringify({...JSON.parse(row.payload),...changes}),account.member)
 audit('Profile updated for review',account.member)
 return send({ok:true})
 }
 if(path==='api/submit'&&Object.hasOwn(forms,kind)){
 if(trap)return fail()
 if(kind==='Applications'&&!settings()['Applications open'])return fail('Applications are closed.',409)
 const d=clean(forms[kind],data),err=validate(forms[kind],d)
 if(err)return fail(err,400)
 run('INSERT INTO inbox(kind,payload,created,status,notes) VALUES(?,?,?,?,?)',kind,JSON.stringify(d),now(),'Received','')
 return send({ok:true})
 }
 if(!admin)return fail()
 if(path==='api/issue'){
 const direct=kind==='New member'
 if(!direct&&!['Members','Applications','Enquiries'].includes(kind))return fail('Choose a valid source.',400)
 const code=employee.trim().toUpperCase()||'LE-'+randomBytes(4).toString('hex').toUpperCase()
 if(!/^[A-Z0-9][A-Z0-9_-]{2,31}$/.test(code)||code==='ADMIN')return fail('Use 3–32 letters, digits, hyphens or underscores.',400)
 if(direct?id!==undefined:!Number.isSafeInteger(id))return fail('Select a valid record.',400)
 const fromMember=kind==='Members'
 let info
 if(direct){
  const schema={Name:1,Role:1,Domain:names}
  const details=clean(schema,data),err=validate(schema,details)
  if(err)return fail(err,400)
  if(all('SELECT 1 FROM employees WHERE employee=?',code).length)return fail('Employee ID is already in use.',409)
  info={'Full name':details.Name,Role:details.Role,Domain:details.Domain}
 }else{
 const source=fromMember?all("SELECT payload FROM content WHERE kind='Members' AND id=?",id)[0]:all('SELECT payload FROM inbox WHERE id=? AND kind=?',id,kind)[0]
 if(!source)return fail('Record unavailable.',404)
 if(all('SELECT 1 FROM employees WHERE employee=? OR '+(fromMember?'member':'source')+'=?',code,id).length)return fail('Employee ID or record is already linked.',409)
 info=JSON.parse(source.payload)
 if(fromMember&&info.Sample)return fail('Replace the sample profile and clear Sample before issuing access.',400)
 }
 const temp=temporary()
 db.exec('BEGIN IMMEDIATE')
 try{
 let member=id
 if(!fromMember){
 const profile={Name:info['Full name'],Role:direct?info.Role:'Member',Domain:names.includes(info.Domain)?info.Domain:names[0],Bio:'', 'Photo URL':'','Portfolio URL':info['Portfolio URL']||'',Sample:false,'Profile consent':false}
 member=run("INSERT INTO content(kind,payload,visible) VALUES('Members',?,0)",JSON.stringify(profile)).lastInsertRowid
 if(!direct)run("UPDATE inbox SET status='Selected' WHERE id=?",id)
 }
 run('INSERT INTO employees(employee,member,source,salt,digest,expires,created) VALUES(?,?,?,?,?,?,?)',code,member,fromMember||direct?null:id,temp.salt,temp.digest,temp.expires,now())
 audit('Employee ID issued',member);db.exec('COMMIT')
 }catch(e){db.exec('ROLLBACK');throw e}
 return send({employee:code,password:temp.password})
 }
 if(path==='api/account'){
 const employee=body.employee?.trim().toUpperCase()||''
 const target=all('SELECT * FROM employees WHERE employee=?',employee)[0]
 if(!target||!['disable','enable','reset'].includes(action))return fail('Unknown account action.',400)
 revoke(employee)
 if(action==='reset'){
 const temp=temporary()
 run('UPDATE employees SET salt=?,digest=?,expires=? WHERE employee=?',temp.salt,temp.digest,temp.expires,employee)
 audit('Password reset',target.member)
 return send({employee,password:temp.password})
 }
 run('UPDATE employees SET enabled=? WHERE employee=?',Number(action==='enable'),employee)
 audit('Account '+action,target.member);return send({ok:true})
 }
 if(path==='api/save'&&Object.hasOwn(schemas,kind)){
 if(kind==='Members'&&data.Sample===true&&id&&all('SELECT 1 FROM employees WHERE member=?',id).length)return fail('An employee profile cannot be marked Sample.',409)
 const d=clean(schemas[kind],data),err=validate(schemas[kind],d)
 if(err)return fail(err,400)
 if(visible&&!d.Sample){
 if(kind==='Members'&&!d['Profile consent']||kind==='Projects'&&!d['Media approved']||kind==='Achievements'&&(!d.Verified||!d.Evidence)||kind==='Opportunities'&&!d['Official source'])return fail('Confirm consent, verification or the official HTTPS source before publishing.',400)
 }
 if(id!==undefined&&!all('SELECT id FROM content WHERE id=? AND kind=?',id,kind).length)return fail('Record unavailable.',404)
 const keyId=kind==='Settings'||kind.startsWith('Page ')?all("SELECT id FROM content WHERE kind=?",kind)[0]?.id:id
 let rename
 if(kind==='Domains'){
 const existing=all("SELECT id,json_extract(payload,'$.Name') AS name FROM content WHERE kind='Domains'")
 if(existing.some(x=>x.id!==id&&x.name.toLowerCase()===d.Name.toLowerCase()))return fail('Domain already exists.',409)
 const old=existing.find(x=>x.id===id)
 if(old&&old.name!==d.Name)rename=()=>run("UPDATE content SET payload=json_set(payload,'$.Domain',?) WHERE json_extract(payload,'$.Domain')=?",d.Name,old.name)
 }
 const args=[JSON.stringify(d),Number(!!visible||kind==='Domains'),kind]
 db.exec('BEGIN IMMEDIATE')
 try{
 rename?.()
 const result=keyId?run('UPDATE content SET payload=?,visible=? WHERE kind=? AND id=?',...args,keyId):run('INSERT INTO content(payload,visible,kind) VALUES(?,?,?)',...args)
 audit('Save '+kind,keyId||result.lastInsertRowid)
 db.exec('COMMIT')
 }catch(error){db.exec('ROLLBACK');throw error}
 if(kind==='Domains')refreshDomains()
 }else if(path==='api/review'&&reviews.includes(status)&&typeof notes==='string'&&notes.length<=5000){
 if(!id||!run('UPDATE inbox SET status=?,notes=? WHERE id=?',status,notes,id).changes)return fail('Submission unavailable.',404)
 audit('Review '+status,id)
 }else if(path==='api/delete'&&admin){
 if(!id||!(kind==='inbox'?all('SELECT id FROM inbox WHERE id=?',id):all('SELECT id FROM content WHERE id=? AND kind=?',id,kind||'')).length)return fail('Record unavailable.',404)
 const domain=kind!=='inbox'&&all("SELECT payload FROM content WHERE id=? AND kind='Domains'",id)[0]
 if(domain&&(names.length===1||all("SELECT 1 FROM content WHERE json_extract(payload,'$.Domain')=?",JSON.parse(domain.payload).Name).length))return fail('Keep at least one domain and reassign linked records first.',409)
 if(kind!=='inbox'){const linked=all('SELECT employee FROM employees WHERE member=?',id)[0];if(linked)revoke(linked.employee)}
 run(kind==='inbox'?'DELETE FROM inbox WHERE id=?':'DELETE FROM content WHERE id=?',id);audit('Delete '+kind,id)
 if(domain)refreshDomains()
 }else if(path==='api/export'&&admin){audit('Export applications');return send(all("SELECT * FROM inbox WHERE kind='Applications'").map(({payload,...r})=>({...r,data:JSON.parse(payload)})))}
 else return fail()
 send({ok:true})
 }catch(error){
 console.error('Request failed',error.code||error.name)
 if(!res.headersSent)fail('Unable to complete request. Please retry.',500)
 else res.destroy()
 }
}
return {handle,dirty}
}
