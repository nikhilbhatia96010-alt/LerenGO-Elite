let page
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches
const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,v))
const number=i=>String(i).padStart(2,'0')
const deckInfo=new WeakMap()
const arrivals=new WeakMap()
function el(className,html=''){
 const node=document.createElement('div');node.className=className;node.innerHTML=html;return node
}
function drag(node,move,end){
 let start=null,last=0,dragged=false
 node.addEventListener('pointerdown',e=>{
 dragged=false
 if(!e.isPrimary||e.button!==0||e.target.closest('button:not(.card), summary, input, .person a'))return
 start=last=e.clientX;dragged=false
 })
 node.addEventListener('pointermove',e=>{
 if(start===null)return
 if(!dragged&&Math.abs(start-e.clientX)<6)return
 dragged=true;node.setPointerCapture(e.pointerId)
 move(e.clientX-last,e.clientX-start);last=e.clientX
 })
 function release(){
 if(start!==null&&dragged)end(last-start)
 start=null
 }
 node.addEventListener('pointerup',release)
 node.addEventListener('pointercancel',release)
 node.addEventListener('pointerleave',e=>{if(!node.hasPointerCapture(e.pointerId))release()})
 node.addEventListener('click',e=>{if(dragged&&e.detail){e.preventDefault();e.stopImmediatePropagation();dragged=false}},true)
}
function gallery(container){
 const cards=[...container.children],count=cards.length
 if(!count)return
 const parent=container.closest('.chapter,.page')
 const dock=el('gallery'),viewport=el('viewport'),track=el('track')
 const tools=el('deckTools',`
 <button class="previous" aria-label="Previous card">←</button>
 <span class="index" aria-live="polite"></span>
 <button class="next" aria-label="Next card">→</button>
 <button class="turn" aria-label="Rotate card 360 degrees">⟳ 360°</button>
 <button class="showGrid">View all</button>`)
 const prev=tools.querySelector('.previous'),next=tools.querySelector('.next'),turn=tools.querySelector('.turn'),all=tools.querySelector('.showGrid')
 container.replaceWith(dock);dock.append(viewport,tools);viewport.append(track)
 dock.setAttribute('role','region');dock.setAttribute('aria-label','Rotating cards')
 viewport.tabIndex=0
 const slots=cards.map((card,i)=>{
 card.classList.add('card');card.draggable=false
 const slot=el('slot'),shell=el('shell'),back=el('reverse','<i></i><small>LERENGO ELITE</small>')
 back.setAttribute('aria-hidden','true')
 shell.append(card,back);slot.append(shell);track.append(slot)
 slot.addEventListener('click',e=>{
 if(i!==active&&!expanded){e.preventDefault();e.stopPropagation();select(i,true)}
 },true)
 return slot
 })
 let active=0,expanded=false,manual=false,lastIndex=-1
 const state={phase:0,scroll(index){
 if(expanded||index===lastIndex)return
 if(manual&&Math.abs(index-lastIndex)===1){manual=false;select(active+Math.sign(index-lastIndex),false)}
 else{manual=false;select(index,false)}
 lastIndex=index
 }}
 deckInfo.set(dock,state)
 function select(value,user){
 if(user)manual=true
 active=(value+count)%count
 tools.querySelector('.index').textContent=number(active+1)+' / '+number(count)
 state.phase=active/count*Math.PI*2
 slots.forEach((slot,i)=>{
 let d=i-active
 if(d>count/2)d-=count
 if(d< -count/2)d+=count
 const a=Math.min(2,Math.abs(d)),s=Math.sign(d)
 slot.style.setProperty('--place',d)
 slot.style.zIndex=5-a
 slot.style.transform=expanded?'none':`translate3d(${s*(a===1?64:99)*Math.min(a,1)}%,${a*3}%,${-a*165}px) rotateY(${s*-42*Math.min(1,a)}deg)`
 slot.style.opacity=expanded?1:[1,.5,0][a]
 slot.style.pointerEvents=expanded||Math.abs(d)<2?'auto':'none'
 cards[i].inert=!expanded&&i!==active
 slot.classList.toggle('current',i===active)
 if(i!==active&&!expanded)slot.querySelectorAll('details').forEach(d=>d.open=false)
 })
 }
 function rotate(){
 const shell=slots[active].firstElementChild
 if(reduce)return
 shell.getAnimations().forEach(a=>a.cancel())
 shell.animate([{transform:'rotateY(0)'},{transform:'rotateY(180deg) scale(.86)'},{transform:'rotateY(360deg)'}],{duration:1350,easing:'cubic-bezier(.4,.05,.2,1)'})
 }
 turn.onclick=rotate
 if(reduce)turn.hidden=true
 if(!reduce){
 const arrival=new IntersectionObserver(entries=>{
 if(!entries.some(e=>e.isIntersecting&&e.intersectionRatio>=.65))return
 arrival.disconnect()
 if(!document.body.classList.contains('paused')&&!manual&&!expanded)rotate()
 },{threshold:.65})
 arrivals.set(dock,arrival)
 arrival.observe(viewport)
 }
 prev.onclick=()=>select(active-1,true);next.onclick=()=>select(active+1,true)
 if(count===1)prev.hidden=next.hidden=all.hidden=true
 viewport.onkeydown=e=>{
 if(expanded)return
 if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();viewport.focus({preventScroll:true});select(active+(e.key==='ArrowRight'?1:-1),true)}
 }
 all.onclick=()=>{
 expanded=!expanded;manual=true
 dock.classList.toggle('expanded',expanded);parent.classList.toggle('unfolded',expanded)
 all.textContent=expanded?'3D view':'View all';select(active,true)
 dock.scrollIntoView({block:'start',behavior:'instant'})
 }
 drag(viewport,(dx,total)=>{
 if(expanded)return
 if(count===1)slots[active].firstElementChild.style.transform='rotateY('+total*1.25+'deg)'
 else track.style.transform='translateX('+clamp(total,-150,150)*.55+'px) rotateY('+total*.08+'deg)'
 },total=>{
 track.style.transform='';slots[active].firstElementChild.style.transform=''
 if(expanded)return
 if(count===1)rotate()
 else if(Math.abs(total)>30)select(active+(total<0?1:-1),true)
 })
 select(0,false)
}
export function clearGalleries(node){
 node.querySelectorAll('.gallery').forEach(dock=>arrivals.get(dock)?.disconnect())
}
export function upgrade(node){node.querySelectorAll('.grid,.steps').forEach(gallery)}
const parts=['about','domains','steps','opportunities','achievements','team','news','join']
function sculptureSlot(kind,label){
 const holder=el('artifact','<div class="halo"></div><button class="spin">⟳ &nbsp; 360°</button>')
 holder.querySelector('button').setAttribute('aria-label','Spin '+label+' sculpture')
 holder.dataset.kind=kind
 const state={angle:0,extra:0,time:0}
 holder.control=state
 drag(holder,dx=>state.angle+=dx*.018,()=>{})
 holder.querySelector('button').onclick=()=>{state.time=performance.now();state.extra+=Math.PI*2}
 return holder
}
function home(){
 const overview=document.createElement('section')
 overview.className='block'
 while(page.firstElementChild&&!page.firstElementChild.matches('.block'))overview.append(page.firstElementChild)
 page.prepend(overview)
 const chapters=[...page.children]
 chapters.forEach((block,i)=>{
 const kind=parts[i],chapter=el('chapter'),frame=el('frame')
 const title=block.querySelector('h2').textContent
 chapter.id=kind;chapter.dataset.kind=kind
 const art=sculptureSlot(kind,title)
 const label=el('cue','<span>'+number(i+1)+'</span><i></i>'+['The initiative','Disciplines','The process','Event calendar','Recognition','The people','Bulletin','Membership'][i])
 if(i===0)block.querySelector('small').remove()
 block.prepend(label)
 block.replaceWith(chapter);frame.append(block,art);chapter.append(frame)
 chapters[i]=chapter
 const count=block.querySelectorAll('.grid>*,.steps>*').length
 chapter.style.setProperty('--hold',reduce?'0px':(count>1?Math.min(7,count-1)*26+18:10)+'svh')
 })
 const nav=el('sceneNav')
 chapters.forEach((c,i)=>{const a=document.createElement('a');a.href='#'+parts[i];a.setAttribute('aria-label',c.querySelector('h2').textContent);a.innerHTML='<span>'+number(i+1)+'</span>';nav.append(a)})
 document.body.append(nav)
 let currentChapter=-1
 const update=()=>{
 const h=innerHeight
 let current=-1
 chapters.forEach((c,i)=>{
 const r=c.getBoundingClientRect()
 if(r.bottom<0||r.top>h)return
 if(r.top<h*.5&&r.bottom>h*.5)current=i
 const deck=c.querySelector('.gallery')
 if(!deck||reduce||c.classList.contains('unfolded'))return
 const n=deck.querySelectorAll('.slot').length
 const hold=r.height-c.firstElementChild.offsetHeight
 if(hold>0&&getComputedStyle(c.firstElementChild).position==='sticky'){
 const p=clamp((-r.top-h*.085)/Math.max(1,hold-h*.17))
 deckInfo.get(deck).scroll(Math.round(p*(n-1)))
 }
 })
 if(current===currentChapter)return
 currentChapter=current
 nav.classList.toggle('visible',current>=0)
 ;[...nav.children].forEach((a,i)=>a.classList.toggle('active',i===current))
 }
 addEventListener('scroll',update,{passive:true});addEventListener('resize',update)
 requestAnimationFrame(update)
}
function inner(route){
 const banner=el('banner'),copy=el('copy')
 while(page.firstElementChild&&!page.firstElementChild.matches('.grid,.filters,.block,form,#results'))copy.append(page.firstElementChild)
 banner.append(copy,sculptureSlot(route,route));page.prepend(banner)
 if(page.querySelector('.filters'))page.classList.add('catalogue')
}
export function mount(route){
 page=document.querySelector('#explore')
 document.body.classList.add('immersive')
 if(!route)home();else inner(route)
 upgrade(page)
 const pause=document.createElement('button')
 pause.className='motion';pause.textContent='Ⅱ';pause.setAttribute('aria-label','Pause 3D motion')
 let paused=reduce
 if(!reduce){
 document.body.append(pause)
 import('./water.js').then(({water})=>water(pause))
 pause.onclick=()=>{paused=!paused;pause.textContent=paused?'▶':'Ⅱ';pause.setAttribute('aria-label',paused?'Play 3D motion':'Pause 3D motion');document.body.classList.toggle('paused',paused)}
 }
 if(location.hash)document.getElementById(location.hash.slice(1))?.scrollIntoView({behavior:'instant'})
 renderWorld(()=>paused).catch(err=>{console.warn('Static scene fallback',err);document.body.classList.add('no3d')})
}
async function renderWorld(paused){
 if(!window.WebGL2RenderingContext){document.body.classList.add('no3d');return}
 const [T,{studio,sculpture}]=await Promise.all([import('./three.module.js'),import('./sculptures.js')])
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'})
 const canvas=renderer.domElement
 canvas.className='universe';canvas.setAttribute('aria-hidden','true');document.body.prepend(canvas)
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1,.01,80)
 studio(scene);camera.position.z=5.25
 const holders=[...page.querySelectorAll('.artifact')]
 // Only measure models near the viewport. The hero runs its own renderer.
 const nearby=new Set()
 let onStage=false
 const observer=new IntersectionObserver(entries=>{
  for(const e of entries){
   if(e.target===page)onStage=e.isIntersecting
   else if(e.isIntersecting)nearby.add(e.target)
   else nearby.delete(e.target)
  }
 },{rootMargin:'80px 0px'})
 observer.observe(page)
 holders.forEach(node=>observer.observe(node))
 const stars=new T.BufferGeometry(),cloud=[]
 for(let i=0;i<1850;i++)cloud.push(Math.random()*22-11,Math.random()*18-9,Math.random()*9-5)
 stars.setAttribute('position',new T.Float32BufferAttribute(cloud,3))
 const dust=new T.Points(stars,new T.PointsMaterial({size:.012,transparent:true,opacity:.78,color:0x9acbff}))
 scene.add(dust)
 // A field of moving points forms two ridgelines. Recycle rows behind the camera.
 const field=new T.BufferGeometry(),vertices=[]
 for(let i=0;i<118;i++)for(let j=0;j<180;j++)vertices.push((j-90)*.104,0,i*.105)
 field.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 const uniforms={clock:{value:0},distanceZ:{value:0},energy:{value:0}}
 const ridges=new T.Points(field,new T.ShaderMaterial({
 transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms,
 vertexShader:`uniform float clock,distanceZ,energy;varying float alpha;
 void main(){
 float z=mod(position.z+distanceZ,12.39)-8.;
 float x=position.x;
 float y=-1.55+.36*sin(x*1.6+z*.6+clock*.26)+.18*cos(z*1.55+clock*.34+x);
 y+=.23*sin(x*2.3+z)*cos(z*1.8+x*.6)+abs(x)*.088;
 vec4 mv=modelViewMatrix*vec4(x,y,z,1.);
 gl_Position=projectionMatrix*mv;
 gl_PointSize=clamp((5.+energy*2.)/(-mv.z),.9,3.2);
 alpha=(.28+.36*energy)*smoothstep(-8.,-2.,z)*(1.-smoothstep(2.,4.,z));
 }`,
 fragmentShader:`varying float alpha;void main(){gl_FragColor=vec4(.24,.62,1.,alpha*(1.-smoothstep(.26,.5,length(gl_PointCoord-.5))));}`
 }))
 ridges.frustumCulled=false;scene.add(ridges)
 const base=new T.Group();scene.add(base)
 for(const r of [.92,1.02,1.38]){
 const lip=new T.Mesh(new T.TorusGeometry(r,.006,5,100),new T.MeshBasicMaterial({color:0x7dc6ff,transparent:true,opacity:r>1?.35:.85}))
 lip.rotation.x=1.39;lip.position.y=-1.38;base.add(lip)
 }
 const w=()=>document.documentElement.clientWidth
 function resize(){
  const width=w(),height=innerHeight
  const ratio=Math.min(devicePixelRatio,innerWidth<800?1.3:1.1,Math.sqrt(1350000/(width*height)))
  if(renderer.getPixelRatio()!==ratio)renderer.setPixelRatio(ratio)
  renderer.setSize(width,height)
 }
 resize();addEventListener('resize',resize)
 // Compile the first sculpture while the hero is on screen, before the scroll handoff.
 if(page.previousElementSibling&&holders.length&&scrollY===0){
  const first=holders[0]
  first.model=sculpture(first.dataset.kind)
  scene.add(first.model)
  const ready=renderer.compileAsync(scene,camera)
  scene.remove(first.model)
  await ready
 }
 renderer.autoClear=false
 let last=0,time=0,mx=0,my=0,cleared=false,prevY=scrollY,velocity=0
 addEventListener('pointermove',e=>{mx=e.clientX/innerWidth-.5;my=e.clientY/innerHeight-.5})
 function frame(now){
 requestAnimationFrame(frame)
 if(!onStage){
  if(!cleared){renderer.clear();cleared=true}
  return
 }
 if(now-last<30)return
 const dt=Math.min(.07,(now-last)/1000);last=now
 if(!paused())time+=dt
 const width=w(),height=innerHeight
 velocity+=(Math.min(1,Math.abs(scrollY-prevY)/55)-velocity)*.18
 prevY=scrollY
 const visible=Array.from(nearby,node=>[node,node.getBoundingClientRect()]).filter(([,r])=>r.top<height&&r.bottom>0&&r.width>0)
 cleared=false;renderer.clear()
 renderer.setViewport(0,0,width,height)
 camera.aspect=width/height;camera.position.z=5.25;camera.updateProjectionMatrix()
 base.visible=false;dust.visible=true;ridges.visible=true
 uniforms.clock.value=time;uniforms.energy.value=reduce?0:velocity
 uniforms.distanceZ.value=time*.06+(reduce?0:scrollY/height*1.8)
 dust.rotation.z=time*.018;dust.position.z=reduce?0:(scrollY*.002)%9-4
 renderer.render(scene,camera);dust.visible=false;ridges.visible=false;base.visible=true
 for(const [node,r] of visible){
 const model=node.model??=sculpture(node.dataset.kind)
 scene.add(model)
 const control=node.control
 const scroll=reduce?0:clamp((height*.5-r.top-r.height*.5)/height,-1,1)
 const p=clamp((now-control.time)/1450)
 if(control.extra&&p===1){control.angle+=control.extra;control.extra=0}
 const spin=control.extra*p*p*(3-2*p)
 const deck=node.closest('.chapter,.page').querySelector('.gallery')
 const phase=deckInfo.get(deck)?.phase||0
 control.phase=(control.phase||0)+(phase-(control.phase||0))*.1
 const auto=paused()?0:mx*.34
 model.userData.tick(time,time*.31+auto+spin+control.angle+scroll*3.5+control.phase)
 model.position.y=.05+Math.sin(time*1.4)*.052
 model.rotation.x=(node.dataset.kind==='steps'||node.dataset.kind==='projects'?.42:.08)+scroll*.55+(paused()?0:my*.21)
 const size=Math.round(r.width)
 renderer.setViewport(Math.round(r.left),Math.round(height-r.bottom),size,size)
 camera.aspect=1;camera.position.z=5.34+scroll*1.1;camera.updateProjectionMatrix()
 renderer.clearDepth();renderer.render(scene,camera);scene.remove(model)
 }
 }
 requestAnimationFrame(frame)
}
