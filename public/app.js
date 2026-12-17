import {copy} from './copy.js'
import {names,domains,modes,states,forms,syncDomains} from './schema.js?v=17'
import {$,esc,options,api,fields,bind,submit,modal} from './ui.js?v=17'
const route=location.pathname.slice(1),param=new URLSearchParams(location.search),main=$('main')
$('#menu').onclick=()=>$('#menu').setAttribute('aria-expanded',$('nav').classList.toggle('open'))
$('#close').onclick=()=>$('dialog').close()
document.addEventListener('click',e=>{if(!e.target.closest('details'))$('nav details').open=false})
document.addEventListener('keydown',e=>{if(e.key==='Escape'){$('nav details').open=false;$('nav').classList.remove('open');$('#menu').setAttribute('aria-expanded',false)}})
document.querySelectorAll('nav a').forEach(a=>{if(a.pathname===location.pathname)a.setAttribute('aria-current','page')})
main.addEventListener('error',event=>{
 const img=event.target
 if(!(img instanceof HTMLImageElement))return
 const card=img.closest('.person')
 if(!card){img.hidden=true;return}
 const avatar=document.createElement('div')
 avatar.className='avatar'
 avatar.textContent=card.querySelector('h3').textContent.split(/\s+/).slice(0,2).map(s=>s[0]).join('')
 img.replaceWith(avatar)
},true)
const link=(url,text,style='')=>`<a class="btn ${style}" href="${esc(url)}">${text} <span>↗</span></a>`
const join=link('/join','Apply to Join','glass')
const hero=`<section class="hero"><div class="mountains"></div><div class="snow"></div>
<div class="stage"><div class="orbit"></div><div class="fallback"></div></div>
<div class="pitch"><div class="kicker">LerenGO Elite</div><h1>Represent. Compete. <em>Excel.</em></h1>
<p>The official competitive and representation team of LerenGO Private Limited.</p>
<div class="actions">${link('/opportunities','Explore Opportunities')}${join}</div></div>
<div class="controls"><button id="sound" aria-pressed="false"><i class="waves">▏▎▍▎▏</i><span>Sound off</span></button>
<a href="#explore">Scroll to explore <b>↓</b></a><button id="replay"><strong>↻</strong> Replay intro</button></div>
<button hidden id="skip">Skip intro →</button></section>`
if(!route){main.innerHTML='<div class="launch">'+hero+'</div>';import('./intro.js?v=17')}
const svg=path=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${path}"/></svg>`
const grid=a=>'<div class="grid">'+a.join('')+'</div>'
const heading=(tag,title,sub='')=>`<small>${tag}</small><h1>${title}</h1>${sub?'<p>'+sub+'</p>':''}`
const block=(title,body,url='')=>`<section class="block"><div class="row"><h2>${title}</h2>${url?'<a href="/'+url+'">View all ↗</a>':''}</div>${body}</section>`
async function init(){
 if(route)main.innerHTML='<div class="page" role="status" id="loading">Loading…</div>'
 if(route==='admin'||route==='member'){await import('./portal.js?v=17');return}
 const {items,preview}=await api('site'),get=k=>items.filter(x=>x.kind===k),settings=get('Settings')[0]?.data||{}
 $('#loading')?.remove()
 syncDomains(items)
 const text=(section,key)=>esc(get('Page '+section)[0]?.data[key]||copy[section][key])
 if(!route){
 $('.kicker').textContent=get('Page Home')[0]?.data.Brand||copy.Home.Brand
 $('.pitch h1').innerHTML=text('Home','Headline')+' <em>'+text('Home','Accent')+'</em>'
 $('.pitch p').textContent=get('Page Home')[0]?.data.Subtitle||copy.Home.Subtitle
 }
 const steps=block(text("Sections","How it works"),`<div class="steps">${['Discover','Apply','Prepare','Participate','Learn'].map((n,i)=>`<div><small>0${i+1}</small><h3>${n}</h3><p>${[text("Process","Discover"),text("Process","Apply"),text("Process","Prepare"),text("Process","Participate"),text("Process","Learn")][i]}</p></div>`).join('')}</div>`)
const about=text("About","Introduction")
const cta=block(text("Sections","Ready to represent LerenGO?"),`<div class="actions">${join}${link('/organisers','For Organisers')}</div>`)

 const domainCards=grid(get('Domains').map(({data},i)=>`<a class="card" href="/opportunities?domain=${i}">${svg(domains[i%domains.length][2])}<small>${String(i+1).padStart(2,'0')} ↗</small><h3>${esc(data.Name)}</h3><p>${esc(data.Description)}</p></a>`))
 const tag=d=>d.Sample?'<small class="sample">Sample</small>':''
 const profile=({data:d})=>`<div class="card person">${tag(d)}${d['Photo URL']?'<img loading="lazy" alt="" src="'+esc(d['Photo URL'])+'">':'<div class="avatar">'+esc(d.Name.split(' ').map(n=>n[0]).slice(0,2).join(''))+'</div>'}<h3>${esc(d.Name)}</h3><b>${esc(d.Role)}</b><p>${esc(d.Domain)}</p>${d.Stars?'<span class="rating" aria-label="'+d.Stars+' out of 5 stars">'+'★'.repeat(+d.Stars)+'<span>'+'☆'.repeat(5-d.Stars)+'</span></span>':''}<details><summary>View profile</summary><p>${esc(d.Bio)}</p>${d.Awards?'<p class="awards"><b>Awards &amp; recognition</b><br>'+esc(d.Awards)+'</p>':''}${d.WhatsApp?link('https://wa.me/'+d.WhatsApp.replace(/\D/g,''),'WhatsApp','glass'):''}${d['Portfolio URL']?link(d['Portfolio URL'],'Portfolio'):''}</details></div>`
 const date=s=>new Date(s+'T00:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})
 const event=({id,data:d})=>`<button class="card" data-event="${id}">${tag(d)}<small>${esc(d.Status)}</small><h3>${esc(d.Title)} ↗</h3><p>${esc(d.Domain)}</p><p>${esc(d.Format)} · ${esc(d.Location)}<br>Apply by ${date(d.Deadline)}</p></button>`
 const list=(a,fn,empty)=>a.length?grid(a.map(fn)):'<p>'+empty+'</p>'
 const records=k=>list(get(k).reverse(),({data:d})=>`<div class="card">${d['Image URL']?'<img src="'+esc(d['Image URL'])+'" alt="">':''}<small>${esc(d.Category||d.Domain||d.Author)} ${d.Date?date(d.Date):''}</small><h3>${esc(d.Title)}</h3><p>${esc(d.Body||d.Description||d.Event+' · '+d.Result)}</p>${d.Link||d.Evidence?link(d.Link||d.Evidence,d.Evidence?'View evidence':'Read more','glass'):''}</div>`,{Achievements:'Verified selections, participation and awards will appear here once supporting records are approved.',Projects:'Approved prototypes, presentations and case studies will appear here.',News:'No updates published yet.'}[k])
 const filters=team=>`<div class="filters"><input aria-label="Search" placeholder="Search ${team?'members':'opportunities'}…" id="search">${Object.entries(team?{Domain:names}:{Domain:names,Format:modes,Location:[...new Set(get('Opportunities').map(x=>x.data.Location))],Status:states}).map(([k,a])=>`<select aria-label="${k}" id="${k}"><option value="">All · ${k}</option>${options(a,k==='Domain'?names[param.get('domain')]:null)}</select>`).join('')}${team?'':'<label>Deadline by <input type="date" id="until"></label>'}<button id="clear">Reset</button></div><div aria-live="polite" id="results"></div>`
 const form=k=>`<form>${fields(forms[k],{Opportunity:param.get('event')||'',Subject:param.get('subject')||''})}<input hidden name="company" tabindex="-1" autocomplete="off"><a class="wide" target="_blank" href="/policies">Privacy & code of conduct ↗</a>${submit(k==='Applications'?'Submit application':'Send enquiry')}</form>`
 const pages={
 about:()=>heading('About ELITE',text("Headings","About ELITE / One team, eight disciplines."),about)+block(text("Sections","Our purpose"),grid([['Vision',text("About","Vision")],['Mission',text("About","Mission")],['Objectives',text("About","Objectives")]].map(([n,p])=>'<div class="card"><h3>'+n+'</h3><p>'+p+'</p></div>')))+block(text("Sections","How we operate"),'<p>'+text("About","ELITE operates")+'</p>')+steps+cta,
 domains:()=>heading('Explore ELITE',text("Headings","Explore ELITE / Our domains"),text("Introductions","Our domains"))+domainCards,
 team:()=>heading('People',text("Headings","People / Our team"),text("Introductions","Our team"))+filters(true),
 opportunities:()=>heading('Events & challenges',text("Headings","Events & challenges / Opportunities"),text("Introductions","Opportunities"))+filters(false),
 projects:()=>heading('Portfolio',text("Headings","Portfolio / Projects & work"))+records('Projects'),
 achievements:()=>heading('Team record',text("Headings","Team record / Achievements"))+records('Achievements'),
 news:()=>heading('Bulletin',text("Headings","Bulletin / News & updates"))+records('News'),
 organisers:()=>heading('For organisers',text("Headings","For organisers / Invite a squad."),text("Introductions","Invite a squad."))+block(text("Sections","Share your event"),'<p>'+text("About","Include the")+'</p>'+link('/contact?subject=Event%20invitation','Contact the team')),
 contact:()=>heading('LerenGO Private Limited',text("Headings","LerenGO Private Limited / Contact us"),text("Introductions","Contact us"))+(settings.Email?'<p>'+esc(settings.Email)+'</p>':'')+(settings['Social URL']?link(settings['Social URL'],'Social profile'):'')+form('Enquiries'),
 policies:()=>heading('LerenGO Private Limited',text("Headings","LerenGO Private Limited / Policies"),preview?'Preview policies pending approval before public launch.':'')+Object.keys(copy.Policies).map((k,i)=>block(k,'<p>'+text('Policies',k)+' '+(i?'':esc(settings['Retention policy']||'The retention period awaits confirmation.')+' '+esc(settings['Privacy contact']))+'</p>')).join('')+link('/contact','Contact us'),
 join:()=>heading('Membership',text("Headings","Membership / Join the team"),text("Introductions","Join the team"))+'<p>'+text("About","Reviewers check")+'</p>'+(settings['Applications open']?'<small>'+esc(settings['Apply by'])+'</small>'+form('Applications'):'<p>Applications are currently closed.</p>'+link('/contact','Enquire')),
 '':()=>`<small>About the initiative</small><h2>${text("Sections","About headline")}</h2><p>${about}</p>${link('/about','About ELITE','glass')}`+block(text("Sections","Our domains"),domainCards,'domains')+steps+block(text("Sections","Featured opportunities"),list(get('Opportunities').filter(x=>x.data.Featured),event,'No featured calls right now.'),'opportunities')+block(text("Sections","Team highlights"),records('Achievements'),'achievements')+block(text("Sections","Meet the team"),list(get('Members').slice(0,4),profile,'Approved profiles coming soon.'),'team')+block(text("Sections","Latest updates"),records('News'),'news')+cta}
 main.insertAdjacentHTML('beforeend','<div class="page" id="explore">'+pages[route]()+'</div>')
 const {mount,upgrade,clearGalleries}=await import('./experience.js?v=17')
 mount(route)
 if($('#results')){
 const update=()=>{$('#results').innerHTML=list(get(route==='team'?'Members':'Opportunities').filter(({data:d})=>Object.values(d).join(' ').toLowerCase().includes($('#search').value.trim().toLowerCase())&&[...document.querySelectorAll('.filters select')].every(s=>!s.value||s.value===d[s.id])&&(!$('#until')?.value||d.Deadline<=$('#until').value)),route==='team'?profile:event,'No matches. Try resetting the filters.')
 if(!$('#results .card')&&$('#Domain').value){
 const showAll=document.createElement('button')
 showAll.className='btn glass'
 showAll.textContent=route==='team'?'Show all members':'Show all opportunities'
 showAll.onclick=()=>$('#clear').click()
 $('#results').append(showAll)
 }
 }
 const refresh=()=>{clearGalleries($('#results'));$('.page').classList.remove('unfolded');update();upgrade($('#results'))}
 $('.filters').oninput=refresh;$('#clear').onclick=()=>{document.querySelectorAll('.filters input,.filters select').forEach(el=>el.value='');refresh()};refresh()
 }
 main.onclick=e=>{
 const btn=e.target.closest('[data-event]');if(!btn)return
 const d=items.find(x=>x.id===+btn.dataset.event).data
 modal(tag(d)+'<h2>'+esc(d.Title)+'</h2><p>'+esc(d.Description)+'</p>'+['Domain','Status','Organiser','Eligibility','Format','Location','Fee','Opens','Deadline','Event date'].map(k=>'<div class="line"><b>'+k+'</b> '+esc(d[k])+'</div>').join('')+(d.Sample?'<p>This sample event does not accept registrations.</p>'+(settings['Applications open']?link('/join','Apply for team membership'):''):link(d['Official source'],'Official source','glass')+(settings['Applications open']&&states.slice(0,2).includes(d.Status)?link('/join?event='+encodeURIComponent(d.Title),'Apply'):'')))
 }
 if($('form')){
 const kind=route==='join'?'Applications':'Enquiries'
 bind($('form'),forms[kind],async data=>{await api('submit',{kind,data,trap:$('form').company.value});$('form').outerHTML='<div role="status" class="block" id="success"><small>Received</small><h2>Thank you, '+esc(data['Full name'])+'.</h2><p>Your '+(route==='join'?'application':'message')+' has been saved for review.</p></div>';$('#success').scrollIntoView()})
 }
}
init().catch(e=>{$('#loading')?.remove();main.insertAdjacentHTML('beforeend','<div class="page">Unable to load this page. '+esc(e.message)+' <a class="btn" href="'+esc(location.pathname+location.search)+'">Retry</a></div>');console.error(e)})






