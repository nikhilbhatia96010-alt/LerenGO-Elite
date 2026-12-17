import {chromium} from 'playwright-core'
import {strict as assert} from 'node:assert'
import {start,key} from './fixture.mjs'
import {forms} from '../public/schema.js'
const {url,child,config}=await start()
let browser
try{
 browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
 const page=await browser.newPage({reducedMotion:'reduce',viewport:{width:390,height:844}})
 page.setDefaultTimeout(9000)
 const failures=[],diagnostics=new Set()
 page.on('pageerror',e=>failures.push(e.message))
 page.on('console',m=>{
  if(!['warning','error'].includes(m.type()))return
  if(/401 |403 |WebGL.*performance|GPU stall/.test(m.text()))diagnostics.add(m.text().slice(0,120))
  else failures.push(m.text().slice(0,120))
 })
 page.on('response',r=>{if(r.status()>=400&&!(r.status()===403&&['/api/manage','/api/member/me'].includes(new URL(r.url()).pathname)))failures.push(r.url()+' '+r.status())})
 const el=s=>page.locator(s),click=s=>el(s).click(),wait=s=>el(s).first().waitFor(),fill=(n,v)=>el('[name="'+n+'"]').fill(v)
 const goto=async p=>{
  await page.goto(url+'/'+p)
  await wait(p==='admin'||p==='member'?'.gate,.workspace':'.motion,.artifact')
 }
 const check=async()=>{
  const size=await el('html').evaluate(node=>node.scrollWidth-node.ownerDocument.defaultView.innerWidth)
  if(size>1)failures.push(page.url()+' overflow '+size)
 }
 for(const route of ['','about','domains','opportunities','team','achievements','projects','join','organisers','news','contact','policies','admin','member']){
  await goto(route);await check()
  const links=await el('a[href]').evaluateAll(nodes=>nodes.map(a=>a.href))
  for(const link of new Set(links))if(link.startsWith(url+'/'))assert.equal((await page.request.get(link)).status(),200,link)
 }
 for(const width of [320,768,1024,1440]){
  await page.setViewportSize({width,height:800})
  for(const route of ['','team','join']){await goto(route);await check()}
 }
 await page.setViewportSize({width:390,height:844})
 console.log('Route scan',failures)
 // Hold the main module so we can inspect the very first paint on both menus.
 for(const width of [390,1366]){
  await page.setViewportSize({width,height:820})
  await goto('about')
  if(width===390)await click('#menu')
  const gate=Promise.withResolvers()
  const pattern='**/app.js*'
  const hold=async route=>{await gate.promise;await route.continue()}
  await page.route(pattern,hold)
  try{
   const nav=page.waitForURL('**/domains',{waitUntil:'commit'})
   await Promise.all([nav,el('nav a[href="/domains"]').click({noWaitAfter:true})])
   await wait('header')
   await wait('footer')
   await page.waitForFunction(node=>node.ownerDocument.defaultView.getComputedStyle(node).position==='absolute',await el('header').elementHandle())
   assert.equal(await el('main').innerHTML(),'')
   assert.ok(await el('footer').evaluate(node=>node.getBoundingClientRect().top>=node.ownerDocument.defaultView.innerHeight-1),'Footer flashed at the top during navigation')
  }finally{gate.resolve();await page.unrouteAll({behavior:'wait'})}
  await wait('.artifact')
  assert.equal(await el('nav a[aria-current]').getAttribute('href'),'/domains')
 }
 console.log('PASS first paint with delayed JavaScript on mobile and desktop')
 await page.setViewportSize({width:390,height:844})
 await click('#menu');await wait('nav.open');await page.keyboard.press('Escape')
 assert.equal(await el('#menu').getAttribute('aria-expanded'),'false')
 await el('.viewport').press('ArrowRight');assert.match(await el('.index').innerText(),/02/)
 await el('.viewport').press('ArrowLeft')
 await click('.next');assert.match(await el('.index').innerText(),/02/)
 await click('.previous');await click('.showGrid');await wait('.expanded')
 await click('.showGrid');await click('.current .card');await wait('#results .card')
 assert.equal(await el('#Domain').inputValue(),'Technology & Computing')
 await click('.current [data-event]');await wait('dialog[open]');await click('#close')
 for(const selector of ['#Format','#Location','#Status']){
  await el(selector).selectOption({index:1});assert.ok(await el('#results .card').count());await click('#clear')
 }
 await el('#until').fill('2001-01-01');await wait('#results p');await click('#clear')
 await el('#search').fill('not-found-abc');await wait('#results p');await click('#clear');await wait('#results .card')
 await goto('organisers');await click('a[href*="subject="]');await wait('form')
 assert.equal(await el('[name=Subject]').inputValue(),'Event invitation')
 for(const [kind,fields] of Object.entries(forms)){
  if(kind==='Applications')await goto('join')
  else await goto('contact')
  await click('form button[type=submit]');assert.ok(await el('form:invalid').count())
  for(const [k,t] of Object.entries(fields)){
   const input=el('form [name="'+k+'"]')
   if(t==='yes')await input.check()
   else if(Array.isArray(t))await input.selectOption({index:1})
   else if(t!=='url')await input.fill(t==='email'?'qa@example.org':k==='Full name'?'QA Applicant':'QA')
  }
  await click('form button[type=submit]');await wait('#success')
 }
 console.log('PASS navigation, filtering, modal, enquiry and application')
 await goto('admin')
 await fill('password',config.ADMIN_PASSWORD);await click('.gate button');await wait('#records');await check()
 const tab=async k=>{await click('.sections [data-tab="'+k+'"]');await wait('.management h2:text-is("'+k+'")')}
 for(const k of ['Audit','Members','Pages','Settings','Domains','News','Projects','Participation','Opportunities','Achievements','Enquiries','Employees','Applications']){await tab(k);await check()}
 await click('[data-edit]');await fill('Notes','QA review');await click('dialog [type=submit]');await wait('.notice')
 const download=page.waitForEvent('download');await click('#export');assert.equal((await download).suggestedFilename(),'applications.json')
 await click('[data-issue]');await fill('employee','LE-QA1');await click('dialog [type=submit]');await wait('#done')
 const temp=await el('dialog input[readonly]').last().inputValue()
 await click('#done');await tab('Employees')
 for(const label of ['Disable','Enable']){
  await click('[data-edit]');await wait('#access:text("'+label+'")')
  page.once('dialog',d=>d.accept());await click('#access');await wait('.notice:text("Login access updated")')
 }
 await click('#logout');await wait('.gate')
 await goto('member');await fill('employee','LE-QA1');await fill('password',temp);await click('.gate button')
 await wait('#change')
 const pw=key()
 await fill('current',temp);await fill('password',pw);await fill('confirm',pw);await click('#change button')
 await wait('#profile');await check()
 await fill('Bio','QA biography');await fill('Awards','Finalist');await fill('WhatsApp','+91 98765 43210')
 await el('[name="Profile consent"]').check()
 for(const type of ['png','jpeg']){
  const buffer=await page.screenshot({type,clip:{x:0,y:0,width:80,height:80}})
  await el('input[type=file]').setInputFiles({name:'portrait.'+type,mimeType:'image/'+type,buffer})
  await wait('.photoEdit img:not([hidden])')
  if(type==='png')await click('.photoEdit button')
 }
 await click('#profile [type=submit]');await wait('.notice:text("Profile saved")')
 await click('#logout');await wait('.gate')
 await fill('employee','LE-QA1');await fill('password',pw);await click('.gate button');await wait('#profile')
 await click('#logout');await wait('.gate')
 await goto('admin');await fill('password',config.ADMIN_PASSWORD);await click('.gate button');await wait('#records')
 await tab('News');await click('#add')
 await fill('Title','Browser round trip');await fill('Date','2027-01-15');await fill('Author','QA');await fill('Body','Testing the news form')
 await el('[name=Visible]').check();await click('dialog [type=submit]');await wait('.entry:has-text("Browser round trip")')
 await el('.entry:has-text("Browser round trip") [data-edit]').click()
 page.once('dialog',d=>d.accept());await click('#remove')
 await el('.entry:has-text("Browser round trip")').waitFor({state:'detached'})
 await tab('Members');await el('#find').fill('QA Applicant');await click('[data-edit]')
 await el('[name=Stars]').selectOption('4')
 await click('#approveProfile');await wait('.notice')
 await tab('Pages');await el('#find').fill('Home');await click('[data-edit]')
 await fill('Brand','QA Live Brand');await click('dialog [type=submit]');await wait('.notice')
 await tab('Employees');await click('#createLogin');await fill('Name','Direct Member')
 await el('dialog [name=Domain]').selectOption({index:1})
 await click('dialog [type=submit]');await wait('#done')
 const generatedId=await el('dialog input[readonly]').first().inputValue()
 const generatedPass=await el('dialog input[readonly]').last().inputValue()
 assert.match(generatedId,/^LE-[A-F0-9]{8}$/)
 await wait('#copyAccess')
 await click('#done');await click('#logout');await wait('.gate')
 assert.equal(await el('input[name=user]').inputValue(),'admin')
 await goto('member');await fill('employee',generatedId);await fill('password',generatedPass);await click('.gate button')
 await wait('#change')
 const directPassword=key()
 await fill('current',generatedPass);await fill('password',directPassword);await fill('confirm',directPassword)
 await click('#change button');await wait('#profile')
 assert.equal(await el('#profile [name=Name]').inputValue(),'Direct Member')
 await click('#logout');await wait('.gate')
 console.log('PASS approval and direct employee generation, sign-in, activation and profile')
 await goto('');assert.equal(await el('.kicker').textContent(),'QA Live Brand')
 await goto('team');await el('#search').fill('QA Applicant');await wait('.rating')
 await click('.current summary');await wait('.awards')
 assert.equal(await el('.person a').getAttribute('href'),'https://wa.me/919876543210')
 await el('.person img').evaluate(img=>img.decode())
 console.log('PASS admin tabs, review, export, issue, activation, PNG/JPEG, publication and profile')
 await page.setViewportSize({width:1366,height:840})
 await page.emulateMedia({reducedMotion:'no-preference'})
 await goto('');await wait('.stage.loaded');await wait('#sound')
 await click('#sound');assert.equal(await el('#sound').getAttribute('aria-pressed'),'true')
 await page.mouse.move(40,400)
 await page.mouse.wheel(0,85)
 await page.waitForFunction(node=>node.ownerDocument.defaultView.scrollY>50,await el('main').elementHandle())
 await click('#replay');await wait('#skip:not([hidden])');await click('#skip')
 assert.equal(await el('main').evaluate(node=>node.ownerDocument.defaultView.scrollY),0)
 await wait('.hero:not(.forming)')
 await click('a[href="#explore"]');await wait('#musicDock');await click('#musicDock')
 await click('button[aria-label="Pause 3D motion"]');await wait('body.paused')
 await click('button[aria-label="Play 3D motion"]')
 await wait('canvas.universe')
 await el('.spin').first().click();await el('.turn').first().click()
 await page.mouse.move(250,260);await wait('canvas.water[width]:not([width="1"])')
 await check()
 await goto('team')
 const viewport=el('.viewport')
 await viewport.scrollIntoViewIfNeeded()
 const box=await viewport.boundingBox()
 await page.mouse.move(box.x+box.width*.52,box.y+box.height*.48)
 await page.mouse.down();await page.mouse.move(box.x+box.width*.35,box.y+box.height*.48,{steps:8});await page.mouse.up()
 assert.match(await el('.index').innerText(),/02/)
 console.log('Expected session challenges and renderer diagnostics',Array.from(diagnostics))
 console.log('PASS WebGL, replay, skip, music switches, motion, rotation controls and water')
 assert.deepEqual(failures,[])
}finally{await browser?.close();child.kill()}

