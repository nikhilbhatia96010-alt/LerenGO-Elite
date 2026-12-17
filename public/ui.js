import {validate} from './schema.js?v=17'
export const $=s=>document.querySelector(s),esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")
export const options=(a,v)=>a.map(x=>`<option ${x===v?'selected':''}>${esc(x)}</option>`).join('')
export async function api(path,body){
 let r
 // Read requests can be retried safely. Never replay a submission automatically.
 if(body){
  r=await fetch('/api/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
 }else{
  try{r=await fetch('/api/'+path,{signal:AbortSignal.timeout(8000)})}
  catch(error){if(!navigator.onLine)throw error}
  if(!r||[502,503,504].includes(r.status)){
   r=await fetch('/api/'+path,{signal:AbortSignal.timeout(12000)})
  }
 }
 const d=await r.json().catch(()=>{throw Error('Invalid server response. Please retry.')})
 if(!r.ok)throw Object.assign(Error(d.error||'Unable to complete request.'),{status:r.status})
 return d
}
export function fields(schema,d={}){
 return Object.entries(schema).map(([k,t])=>{
 const v=esc(d[k]),id='name="'+esc(k)+'"',required=(t===1||['yes','area','date','email'].includes(t)||Array.isArray(t))?' required':''
 if(t==='check'||t==='yes')return `<label class="wide check"><input type="checkbox" ${id} ${d[k]?'checked':''}${required}> ${esc(k)}</label>`
 if(t==='notes')return `<label class="wide">Notes<textarea ${id} maxlength="5000">${v}</textarea></label>`
 if(t==='photo')return `<div class="wide photoEdit"><input type="hidden" ${id} value="${v}">
 <img alt="Profile preview" ${v?'src="'+v+'"':'hidden'}>
 <label>Profile photo · PNG or JPEG, up to 10 MB<input type="file" accept="image/png,image/jpeg,.jpg,.jpeg,.png"></label>
 <button type="button" ${v?'':'hidden'}>Remove photo</button></div>`
 if(t==='stars')return `<label>Star rating<select ${id}><option value="">Not rated</option>${[1,2,3,4,5].map(n=>`<option value="${n}" ${+v===n?'selected':''}>${'★'.repeat(n)} · ${n}/5</option>`).join('')}</select></label>`
 if(t==='phone')return `<label>WhatsApp · public if published<input type="tel" ${id} value="${v}" maxlength="24" placeholder="+91 98765 43210"></label>`
 if(k==='Portfolio URL')return `<label>Portfolio link (optional)<input type="url" ${id} value="${v}" maxlength="400" placeholder="https://"></label>`
 if(k==='Awards')return `<label class="wide">Awards & recognition<textarea ${id} maxlength="400" placeholder="Award, event and year">${v}</textarea></label>`
 return `<label class="${t==='area'?'wide':''}">${esc(k)}${required?' *':''}${Array.isArray(t)?`<select ${id} required><option value="">Select</option>${options(t,d[k])}</select>`:t==='area'?`<textarea ${id} required maxlength="5000">${v}</textarea>`:`<input ${id} value="${v}" type="${['date','email','url'].includes(t)?t:'text'}" maxlength="400"${required}>`}</label>`
 }).join('')
}
async function portrait(file){
 if(file.size>10*1024*1024||!['image/jpeg','image/png'].includes(file.type))throw Error('Choose a PNG or JPEG up to 10 MB.')
 const image=await createImageBitmap(file).catch(()=>{throw Error('This photo could not be opened. Choose another PNG or JPEG.')})
 try{
  const canvas=document.createElement('canvas'),size=Math.min(image.width,image.height)
  canvas.width=canvas.height=Math.min(512,size)
  canvas.getContext('2d').drawImage(image,(image.width-size)/2,(image.height-size)/2,size,size,0,0,canvas.width,canvas.height)
  for(const quality of [.9,.76,.55]){
   const url=canvas.toDataURL('image/webp',quality)
   if(url.length<=240000&&url.startsWith('data:image/webp;'))return url
  }
  throw Error('Unable to resize this photo. Try a smaller file.')
 }finally{image.close()}
}
function photoEditor(box,form){
 const input=box.querySelector('[type=file]'),value=box.querySelector('[type=hidden]'),preview=box.querySelector('img')
 const remove=box.querySelector('button'),save=form.querySelector('[type=submit]'),msg=form.querySelector('output')
 function show(url){
  value.value=url
  preview.hidden=remove.hidden=!url
  if(url)preview.src=url
  else preview.removeAttribute('src')
 }
 remove.onclick=()=>{show('');msg.textContent=''}
 input.onchange=async()=>{
  const file=input.files[0]
  if(!file)return
  input.disabled=remove.disabled=save.disabled=true
  msg.textContent='Preparing photo…'
  try{show(await portrait(file));msg.textContent='Photo ready. Save to apply.'}
  catch(error){msg.textContent=error.message}
  finally{input.value='';input.disabled=remove.disabled=save.disabled=false}
 }
}
export function bind(form,schema,handler){
 const box=form.querySelector('.photoEdit')
 if(box)photoEditor(box,form)
 form.onsubmit=async e=>{
 e.preventDefault();const button=form.querySelector('[type=submit]'),msg=form.querySelector('output')
 if(button.disabled)return
 const d=Object.fromEntries(Object.keys(schema).map(k=>{const input=form.elements.namedItem(k);return [k,input.type==='checkbox'?input.checked:input.type==='password'?input.value:input.value.trim()]}))
 button.disabled=true
 try{const err=validate(schema,d);if(err)throw Error(err);await handler(d)}catch(err){msg.textContent=err.message}finally{button.disabled=false}
 }
}
export const submit=label=>`<output role="alert" class="wide"></output><button class="btn" type="submit">${label} →</button>`
export function modal(html){$('article').innerHTML=html;$('dialog').showModal();$('dialog').scrollTop=0}

