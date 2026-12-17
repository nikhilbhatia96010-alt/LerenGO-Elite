import {schemas,profileFields,reviews,syncDomains} from './schema.js?v=17'
import {copy} from './copy.js'
import {$,esc,api,fields,submit,bind,modal} from './ui.js?v=17'
const admin=location.pathname==='/admin',main=$('main'),dialog=$('dialog')
const endpoint=admin?'':'member/'
document.body.classList.add('portal')
document.title=(admin?'Admin':'Member')+' · LerenGO ELITE'
dialog.addEventListener('close',()=>{$('article').replaceChildren()})
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
const pass=(label,name,auto='current-password')=>`<label class="wide">${label}<input type="password" name="${name}" autocomplete="${auto}" required maxlength="256"></label>`
const date=v=>new Date(v).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})
const title=d=>d.Name||d.Title||d.Event||d['Full name']||'Site settings'
const tabs=['Applications','Enquiries','Employees','Members','Pages','Domains','Opportunities','News','Projects','Achievements','Participation','Settings','Audit']
let expiry,request=0
function showError(error){
 const out=$('.workspace output[data-error]')||document.createElement('output')
 out.dataset.error='true'
 out.setAttribute('role','alert')
 out.textContent=error.message
 if($('.workspace'))$('.workspace').prepend(out)
 else main.prepend(out)
}
const switcher=typeof BroadcastChannel==='function'?new BroadcastChannel('elite-session'):null
if(switcher)switcher.onmessage=()=>location.reload()
function login(){
 request++
 clearTimeout(expiry)
 dialog.close()
 main.innerHTML=`<div class="gate"><form><i class="insignia"></i><small>LerenGO ELITE · ${['localhost','127.0.0.1'].includes(location.hostname)?'Local preview':'Online'}</small><h1>${admin?'Admin':'Member'} login</h1>
 ${admin?'<p>Use the admin password for this site. Local and live passwords are separate.</p><label>Admin ID<input readonly name="user" autocomplete="username" value="admin"></label>':'<p>Use the Employee ID issued by your admin. A team card alone does not create a login.</p><label>Employee ID<input name="employee" required autocomplete="username" placeholder="LE-XXXXXXXX"></label>'}
 ${pass('Password','password')}<label class="check"><input type="checkbox" id="reveal"> Show password</label>${submit('Sign in')}
 <a href="${admin?'/member':'/admin'}">${admin?'Member':'Admin'} login ↗</a></form></div>`
 $('#reveal').onchange=()=>{$('.gate [name=password]').type=$('#reveal').checked?'text':'password'}
 bind($('main form'),admin?{user:1,password:1}:{employee:1,password:1},async data=>{
 await api(endpoint+'login',data);switcher?.postMessage('changed');await load()
 window.scrollTo({top:0,behavior:'instant'})
 })
}
function layout(label,body,msg=''){
 main.innerHTML=`<div class="page workspace"><div class="row"><small>LerenGO ELITE / ${admin?'Administration':'Member portal'}</small><button id="logout">Sign out ↗</button></div>
 <h1>${esc(label)}</h1>${msg?'<p class="notice" role="status">'+esc(msg)+'</p>':''}${body}</div>`
 $('#logout').onclick=async()=>{
 try{await api(endpoint+'logout',{});switcher?.postMessage('changed');login()}
 catch{showError(Error('Sign out failed. Check your connection and try again.'))}
 }
}
function memberView(model,msg){
 const {employee,profile,visible,reset}=model
 const passwordForm=`<form id="change"><h3 class="wide">${reset?'Choose your personal password':'Change password'}</h3>
 <p class="wide">Enter your ${reset?'temporary':'current'} password and choose at least 12 characters.</p>
 ${pass(reset?'Temporary password':'Current password','current')}${pass('New password','password','new-password')}${pass('Repeat new password','confirm','new-password')}${submit('Update password')}</form>`
 layout(reset?'Activate account':'My profile',`<div class="identity"><strong>${esc(employee)}</strong>${reset?'':` · ${esc(profile.Role)} · ${esc(profile.Domain)} · ${visible?'Published':'Private'}`}</div>
 ${reset?passwordForm:`<form id="profile"><p class="wide">Saving makes your profile private until the admin reviews it. Consent is optional. Choose a photo from your device. Leave WhatsApp blank to keep your number private.</p>${fields(profileFields,profile)}${submit('Save profile')}</form><details><summary>Change password ↓</summary>${passwordForm}</details>`}`,msg)
 bind($('#change'),{current:1,password:1,confirm:1},async d=>{
 if(d.password!==d.confirm)throw Error('The new passwords must match.')
 await api('member/password',d);switcher?.postMessage('changed');await load(null,'Password updated.')
 })
 if(!reset)bind($('#profile'),profileFields,async data=>{await api('member/profile',{data});await load(null,'Profile saved for admin review.')})
}
function credentials(result,kind){
 modal(`<small>Private · shown once</small><h2>Login details</h2>
 <p>Share these details privately with the intended member. The temporary password expires in 24 hours and must be changed at first login.</p>
 <label>Employee ID<input readonly value="${esc(result.employee)}"></label>
 <label>Temporary password<input readonly autocomplete="off" value="${esc(result.password)}"></label>
 <p>Login at <a href="/member" target="_blank">${esc(location.origin)}/member</a></p>
 <div class="actions"><button class="btn" id="copyAccess">Copy login details</button><button class="btn glass" id="done">Done</button></div><output role="status" id="copyStatus"></output>`)
 $('#copyAccess').onclick=async()=>{
  const status=$('#copyStatus')
  try{
   await navigator.clipboard.writeText(['LerenGO ELITE',location.origin+'/member','Employee ID: '+result.employee,'Temporary password: '+result.password,'Sign in within 24 hours and set your own password (12+ characters).'].join('\n'))
   status.textContent='Copied. Share only with this member.'
  }catch{status.textContent='Clipboard unavailable. Select and copy the two fields above.'}
 }
 $('#done').onclick=()=>dialog.close()
 load(kind,'Employee access updated.')
}
function createLogin(){
 const schema={Name:1,Role:1,Domain:schemas.Members.Domain}
 modal(`<small>Employee access</small><h2>Create member login</h2>
 <p>This creates a private profile. The member can edit their own profile after setting a password. For an existing profile or application, use Issue ID on that record instead.</p>
 <form>${fields(schema,{Role:'Member'})}
 <label>Employee ID (optional)<input name="employee" maxlength="32" autocomplete="off" placeholder="Generate automatically"></label>
 ${submit('Generate login')}</form>`)
 bind($('dialog form'),{...schema,employee:0},async ({employee,...data})=>{
  const result=await api('issue',{kind:'New member',employee,data})
  credentials(result,'Employees')
 })
}
function issue(row,kind){
 modal(`<small>Employee access</small><h2>${esc(title(row.data))}</h2><p>${kind==='Members'?'Link this profile to a login.':'This will mark the submission Selected and create a private member profile. Review the role and domain under Members.'}</p>
 <form><label class="wide">Employee ID<input name="employee" maxlength="32" placeholder="Leave blank to generate automatically"></label>${submit('Issue Employee ID')}</form>`)
 bind($('dialog form'),{employee:0},async d=>credentials(await api('issue',{kind,id:row.id,...d}),kind))
}
function adminView(model,kind,msg){
 const {items,employees,inbox,audit}=model
 syncDomains(items)
 const accounts=kind==='Employees',pages=kind==='Pages',logs=kind==='Audit',mail=['Applications','Enquiries'].includes(kind)
 const rows=accounts?employees:pages?Object.keys(copy).map(key=>items.find(x=>x.kind==='Page '+key)||{kind:'Page '+key,data:copy[key]}):logs?audit:(mail?inbox:items).filter(x=>x.kind===kind)
 const canAdd=!accounts&&!mail&&!pages&&!logs&&!(kind==='Settings'&&rows.length)
 const links=new Map(employees.map(a=>[mail?a.source:a.member,a]))
 const linked=x=>mail||kind==='Members'?links.get(x.id):undefined
 const profiles=new Map(items.filter(m=>m.kind==='Members').map(m=>[m.id,m]))
 const profileOf=x=>profiles.get(x.member)
 const name=x=>accounts?profileOf(x)?.data.Name:pages?x.kind.slice(5):logs?x.action:title(x.data)
 const samplesShown=items.find(x=>x.kind==='Settings')?.data['Show sample cards']??model.preview
 const label=x=>accounts?(x.enabled?x.expires?(x.expires>Date.now()?'Awaiting activation':'Password expired'):'Active':'Disabled'):mail?x.status:logs?x.role:pages?x.id?'Edited':'Default':x.data.Sample?(samplesShown&&x.visible?'Sample':'Sample · hidden'):x.visible?'Published':'Private'
 const info=x=>accounts?x.employee:pages?'Website copy':logs?date(x.time)+' · #'+x.record:mail?date(x.created)+' · '+x.data.Email:[x.data.Role,x.data.Domain,x.data.Status,x.data.Author].filter(Boolean).join(' · ')
 const nav=tabs.map(t=>`<button data-tab="${t}" class="${t===kind?'active':''}">${t}</button>`).join('')
 const buttons=`${accounts?'<button class="btn" id="createLogin">+ Create member login</button>':''}${canAdd?'<button class="btn" id="add">+ Add record</button>':''}${kind==='Applications'?'<button id="export" class="btn glass">Export JSON ↓</button>':''}`
 layout('Admin dashboard',`<div class="stats">${['Applications','Enquiries','Employees','Members'].map(t=>`<button data-tab="${t}"><span>${t}</span><b>${t==='Employees'?employees.length:[...items,...inbox].filter(x=>x.kind===t).length}</b></button>`).join('')}</div>
 <div class="management"><aside class="sections">${nav}</aside><section><div class="row"><h2>${kind}</h2>${buttons}</div>
 <p>${mail?'Review the submission and save your notes. Issue an Employee ID when ready to grant access.':accounts?'Create a login here, or select Issue ID on an application, enquiry or existing member. Use Manage to reset a password or suspend access.':pages?'Edit the text displayed across the website.':kind==='Members'?'Review private profiles before publishing. Replace samples before issuing a login.':kind==='Settings'?'Applications open enables the Join form. Show sample cards displays visible examples on the public website. Sample events never accept registrations.':''}</p>
 <input id="find" type="search" placeholder="Search ${kind.toLowerCase()}…" aria-label="Search records">
 <div id="records"></div></section></div>`,msg)
 document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>load(b.dataset.tab))
 if($('#createLogin'))$('#createLogin').onclick=createLogin
 if($('#add'))$('#add').onclick=()=>edit({kind,data:{}})
 if($('#export'))$('#export').onclick=async()=>{
 try{
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(await api('export',{}),null,2)],{type:'application/json'}));a.download='applications.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
 }catch(error){showError(error)}
 }
 function render(){
 const find=$('#find').value.trim().toLowerCase()
 $('#records').innerHTML=rows.map((x,i)=>{
 const account=linked(x)
 if(![name(x),info(x),label(x),account?.employee].join(' ').toLowerCase().includes(find))return ''
 const canIssue=!account&&(mail||kind==='Members'&&!x.data.Sample)
 return `<div class="entry"><div><b>${esc(name(x))}</b><div>${esc(info(x))}</div>${account?'<strong>'+esc(account.employee)+'</strong>':''}</div><span>${esc(label(x))}</span>
 ${logs?'':`<div class="actions"><button data-edit="${i}">${accounts?'Manage':mail?'Review':'Edit'} ↗</button>${canIssue?'<button data-issue="'+i+'">Issue ID</button>':''}</div>`}</div>`
 }).join('')||'<p>No records found.</p>'
 document.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>accounts?manage(rows[b.dataset.edit]):edit(rows[b.dataset.edit]))
 document.querySelectorAll('[data-issue]').forEach(b=>b.onclick=()=>issue(rows[b.dataset.issue],kind))
 }
 $('#find').oninput=render;render()
 function manage(x){
 const action=x.enabled?'disable':'enable'
 modal(`<small>${esc(x.employee)}</small><h2>${esc(name(x))}</h2><p>${label(x)} · Issued ${date(x.created)}</p>
 <div class="actions"><button id="access" class="btn">${x.enabled?'Disable':'Enable'} login</button><button id="reset" class="btn glass">Reset password</button></div><output role="alert"></output>`)
 async function change(action){
 if(!confirm(action==='reset'?'Replace the password and sign this member out?':action==='disable'?'Sign out this member and suspend access?':'Allow this member to sign in again?'))return
 const controls=[...dialog.querySelectorAll('button:not(#close)')]
 controls.forEach(b=>b.disabled=true)
 try{const result=await api('account',{employee:x.employee,action})
 if(action==='reset')credentials(result,kind)
 else{dialog.close();load(kind,'Login access updated.')}
 }catch(e){const out=$('dialog output');if(out)out.textContent=e.message;else showError(e)}
 finally{controls.forEach(b=>b.disabled=false)}
 }
 $('#access').onclick=()=>change(action);$('#reset').onclick=()=>change('reset')
 }
 function edit(row){
 const {id,data}=row,hasVisibility=!pages&&!mail&&!['Domains','Settings','Participation'].includes(kind)
 const reviewProfile=kind==='Members'&&id&&!data.Sample&&!row.visible
 const schema=mail?{Status:reviews,Notes:'notes'}:{...schemas[row.kind],...(hasVisibility?{Visible:'check'}:{})}
 modal('<small>'+esc(row.kind)+'</small><h2>'+esc(pages?name(row):mail?title(data):id?'Edit record':'New record')+'</h2>'+
 (mail?Object.entries(data).map(([k,v])=>'<div class="line"><b>'+esc(k)+'</b>'+esc(v)+'</div>').join(''):'')+
 '<form>'+fields(schema,mail?{Status:row.status,Notes:row.notes}:{'Show sample cards':samplesShown,...data,Visible:row.visible})+submit('Save')+
 (reviewProfile?'<button type="button" class="btn glass" id="approveProfile">Approve &amp; publish</button>':'')+
 (id?'<button type="button" id="remove">'+(pages?'Restore default text':'Delete permanently')+'</button>':'')+'</form>')
 const refresh=()=>{dialog.close();load(kind,'Changes saved.')}
 if($('#approveProfile'))$('#approveProfile').onclick=()=>{
 const form=$('dialog form')
 if(!form.elements.namedItem('Profile consent').checked||form.elements.namedItem('Sample').checked){
  form.querySelector('output').textContent='Confirm member consent and clear Sample before publication.'
  return
 }
 if(form.querySelector('[type=submit]').disabled||!form.reportValidity())return
 form.elements.namedItem('Visible').checked=true
 form.requestSubmit()
 }
 if($('#remove'))$('#remove').onclick=async()=>{
 if(!confirm(pages?'Restore the original text?':kind==='Members'?'Delete the profile and its linked login permanently?':'Permanently delete this record?'))return
 try{await api('delete',{id,kind:mail?'inbox':row.kind});refresh()}catch(e){$('dialog output').textContent=e.message}
 }
 bind($('dialog form'),schema,async d=>{
 await api(mail?'review':'save',{id,kind:row.kind,data:d,visible:hasVisibility?d.Visible:kind!=='Participation',status:d.Status,notes:d.Notes});refresh()
 })
 }
}
async function load(kind,msg=''){
 const current=++request
 let model
 try{model=await api(admin?'manage':'member/me')}catch(error){
 if(current!==request)return
 if([401,403].includes(error.status))return login()
 if(!$('.workspace'))login()
 return showError(error)
 }
 if(current!==request)return
 clearTimeout(expiry);expiry=setTimeout(login,Math.max(0,model.remaining??model.until-Date.now()))
 if(admin)adminView(model,kind||'Applications',msg)
 else memberView(model,msg)
}
if(main.hasAttribute('data-anonymous'))login()
else await load()

