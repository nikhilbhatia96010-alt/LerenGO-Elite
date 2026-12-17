import {strict as assert} from 'node:assert'
import {start,key} from './qa/fixture.mjs'
import {forms} from './public/schema.js'
const {child,url:origin,config:env}=await start()
try{
let cookie=''
async function call(path,body,status=200){
 const r=await fetch(origin+'/api/'+path,{method:body?'POST':'GET',headers:{cookie,origin,'content-type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(3000)})
 const d=await r.json()
 assert.equal(r.status,status,path+' '+d.error)
 if(r.headers.has('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0]
 return d
}
const login=user=>call('login',{user,password:env[user.toUpperCase()+'_PASSWORD']})
for(const path of ['','about','domains','team','join','contact','opportunities','organisers','policies','news','projects','achievements','admin','member','sitemap.xml','robots.txt','style.css','app.js','portal.js','portal.css','copy.js','intro.js','logo.png','summit.png','mark.webp','summit.webp']){
 const res=await fetch(origin+'/'+path)
 assert.equal(res.status,200,path);await res.arrayBuffer()
}
await call('manage',undefined,403)
await call('submit',{kind:'Applications',data:{}},400)
for(const [kind,fields] of Object.entries(forms)){
 const data=Object.fromEntries(Object.entries(fields).map(([k,t])=>[k,t==='email'?'test@example.org':t==='url'?'':Array.isArray(t)?t[0]:t==='yes'?true:'test']))
 await call('submit',{kind,data})
 await call('submit',{kind,data,trap:'spam'},403)
}
for(const user of ['editor','reviewer'])await call('login',{user,password:env[user.toUpperCase()+'_PASSWORD']},401)
await login('admin')
const {inbox}=await call('manage')
assert.equal(inbox.length,2)
await call('review',{id:inbox[1].id,status:'Shortlisted',notes:'test'})
const model=await call('manage')
assert.equal(model.inbox.length,2)
const member=model.items[0]
member.data.Sample=false;member.data.Name='Test Member'
await call('save',member,400)
member.data['Profile consent']=true
const photo='data:image/webp;base64,UklGRiYAAABXRUJQVlA4IBoAAAAwAQCdASoEAAQAAIAOJaQAA3AA/v9gGAAAAA=='
Object.assign(member.data,{'Photo URL':photo,WhatsApp:'+91 98765 43210',Awards:'Finalist',Stars:'5'})
for(const bad of [{Stars:'6'},{WhatsApp:'invalid'},{'Photo URL':'data:image/webp;base64,UklGRxyz'}]){
 await call('save',{...member,data:{...member.data,...bad}},400)
}
await call('save',member)
const published=(await call('site')).items[0].data
assert.equal(published.Stars,'5')
assert.equal(published.Awards,'Finalist')
assert.equal(published.WhatsApp,member.data.WhatsApp)
const url=origin+published['Photo URL']
assert.equal(Buffer.from(await (await fetch(url)).arrayBuffer()).toString('base64'),photo.split(',')[1])
assert.equal((await call('site')).items[0].data.Name,'Test Member')
await call('save',{...member,visible:false})
assert.equal((await fetch(url)).status,404)
assert.ok(!(await call('site')).items.find(x=>x.id===member.id))
assert.equal((await call('export',{}))[0].status,'Shortlisted')
const adminCookie=cookie
const issue={kind:'Applications',id:inbox[1].id,employee:'le-test'}
const first=await call('issue',issue)
assert.equal(first.employee,'LE-TEST')
await call('issue',issue,409)
const second=await call('issue',{kind:'Enquiries',id:inbox[0].id})
assert.ok(second.employee.startsWith('LE-'))
const employees=(await call('manage')).employees
assert.equal(employees.length,2)
assert.ok(!JSON.stringify(employees).includes(first.password))
await call('member/login',first)
const activationCookie=cookie
cookie=adminCookie
await call('manage',undefined,403)
cookie=activationCookie
assert.equal((await call('member/me')).reset,true)
const data={Name:'Personal name',Bio:'My work','Profile consent':true}
await call('member/profile',{data},403)
const password=key()
await call('member/password',{current:first.password,password})
await call('member/login',first,401)
await call('manage',undefined,403)
await call('save',{kind:'News'},403)
await call('issue',issue,403)
await call('export',{},403)
await call('member/profile',{data:{...data,Role:'Admin'}},403)
await call('member/profile',{data:{...data,Stars:'5'}},403)
data['Photo URL']=photo
await call('member/profile',{id:employees[0].member,data},403)
await call('member/profile',{data})
assert.equal((await call('member/me')).profile['Photo URL'],photo)
assert.equal((await call('member/me')).profile.Name,data.Name)
assert.ok(!JSON.stringify(await call('site')).includes('Personal name'))
const memberCookie=cookie
cookie=''
await login('admin')
assert.equal((await call('manage')).items.find(x=>x.id===employees[0].member).data.Name,'test')
await call('account',{employee:first.employee.toLowerCase(),action:'disable'})
cookie=memberCookie
await call('member/me',undefined,403)
await call('member/login',{employee:first.employee,password},401)
await login('admin')
await call('account',{employee:first.employee,action:'enable'})
const reset=await call('account',{employee:first.employee,action:'reset'})
await call('member/login',{employee:first.employee,password},401)
await call('member/login',reset)
await call('member/logout',{})
await login('admin')
await call('save',{kind:'Page Home',visible:true,data:{Brand:'Test',Headline:'New',Accent:'Headline',Subtitle:'Subtitle'}})
assert.equal((await call('site')).items.find(x=>x.kind==='Page Home').data.Brand,'Test')
await call('save',{kind:'Domains',data:{Name:'New domain',Description:'Test description'}})
assert.ok((await call('site')).items.some(x=>x.data.Name==='New domain'))
const direct={kind:'New member',data:{Name:'Private member',Role:'Team lead',Domain:'New domain'}}
await call('issue',{...direct,data:{}},400)
await call('issue',{...direct,employee:'admin'},400)
await call('issue',{...direct,employee:first.employee},409)
const generated=await call('issue',direct)
assert.match(generated.employee,/^LE-[A-F0-9]{8}$/)
const account=(await call('manage')).employees.find(x=>x.employee===generated.employee)
assert.equal(account.source,null)
assert.ok(!(await call('site')).items.some(x=>x.id===account.member))
await call('member/login',generated)
await call('member/password',{current:generated.password,password:key()})
assert.equal((await call('member/me')).profile.Role,'Team lead')
await call('issue',direct,403)
await call('manage',undefined,403)
await login('admin')
await call('delete',{id:inbox[0].id,kind:'inbox'})
assert.equal((await call('manage')).inbox.length,1)
await call('logout',{})
await call('manage',undefined,403)
console.log('PASS routes, assets, forms, spam, review, consent, visibility, role access, export, deletion and logout')
}finally{child.kill()}


