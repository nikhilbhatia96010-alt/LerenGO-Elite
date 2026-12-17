// Original 16-bar score in D major. Each row holds a bass, three voices
// and the melody as [beat, MIDI pitch] pairs. Rests leave room for the hall.
const score=[
 [38,57,62,66, [[0,69],[1.5,76],[2.5,74]]],
 [35,54,59,62, [[.5,73],[1,74],[2,69]]],
 [31,55,59,62, [[0,67],[1.5,69],[2,71],[3,74]]],
 [33,52,57,62, [[.5,69],[2,64]]],
 [42,57,62,66, [[0,66],[1,69],[1.5,74],[3,76]]],
 [31,55,59,62, [[0,78],[1.5,76],[2,74]]],
 [35,54,59,62, [[.5,71],[1.5,69],[3,66]]],
 [33,52,57,61, [[0,64],[2.5,69]]],
 [38,57,62,66, [[0,74],[1,76],[1.5,78],[3,81]]],
 [37,57,61,64, [[.5,76],[2,73],[3,69]]],
 [35,54,59,62, [[0,71],[1.5,74],[2,78],[3,76]]],
 [31,55,59,62, [[0,74],[2,71]]],
 [40,55,59,64, [[.5,67],[1,71],[2.5,76]]],
 [42,57,62,66, [[0,74],[1.5,69],[2.5,66]]],
 [31,55,59,62, [[0,67],[1.5,71],[2,74],[3,69]]],
 [33,52,57,62, [[0,64],[2,61]]]
]

function ensemble(ctx){
 const mix=ctx.createGain(),volume=ctx.createGain(),hall=ctx.createConvolver(),wet=ctx.createGain()
 volume.gain.value=0
 mix.connect(volume)
 mix.connect(hall).connect(wet).connect(volume)
 wet.gain.value=.29
 volume.connect(ctx.destination)
 const impulse=ctx.createBuffer(2,Math.floor(ctx.sampleRate*3.6),ctx.sampleRate)
 for(let c=0;c<2;c++){
  const samples=impulse.getChannelData(c)
  let noise=0
  for(let i=Math.floor(ctx.sampleRate*.032);i<samples.length;i++){
   noise=noise*.76+(Math.random()-.5)*.24
   samples[i]=noise*(1-i/samples.length)**3
  }
 }
 hall.buffer=impulse
 const beat=60/72
 function note(midi,time,level,pan,voice='piano'){
  const strings=voice==='strings',bell=voice==='bell'
  const bus=ctx.createStereoPanner()
  bus.pan.value=pan
  bus.connect(mix)
  const parts=strings?[[.997,.54],[1.003,.46],[2.001,.13],[3,.045]]:
   bell?[[1,1],[2.006,.25],[3.98,.09]]:[[1,1],[1.0016,.32],[2.001,.39],[3.005,.16],[4.01,.062],[5.02,.034]]
  for(const [ratio,weight] of parts){
   const osc=ctx.createOscillator(),env=ctx.createGain()
   osc.frequency.value=440*2**((midi-69)/12)*ratio
   const peak=level*weight
   const attack=strings?1.32:bell?.022:.009
   const length=strings?5.7:(bell?4.8:midi<50?5.3:3.8)/Math.sqrt(ratio)
   env.gain.setValueAtTime(0,time)
   env.gain.linearRampToValueAtTime(peak,time+attack)
   if(strings)env.gain.linearRampToValueAtTime(peak*.78,time+2.9)
   env.gain.exponentialRampToValueAtTime(peak*.0005,time+length)
   osc.connect(env).connect(bus)
   osc.start(time);osc.stop(time+length+.02)
  }
 }
 let bar=0,next=ctx.currentTime+.06
 function schedule(){
  if(next<ctx.currentTime)next=ctx.currentTime+.04
  while(next<ctx.currentTime+1){
   const [bass,a,b,c,melody]=score[bar]
   note(bass,next,.083,-.09)
   ;[a,b,c].forEach((pitch,i)=>note(pitch,next,.023,[-.52,.03,.46][i],'strings'))
   note(a,next+.52*beat,.043,-.32)
   note(c,next+1.04*beat,.036,.25)
   note(b,next+2.53*beat,.038,-.23)
   if(bar%2===0)note(a+12,next+3.51*beat,.024,.34)
   melody.forEach(([offset,pitch],i)=>note(pitch,next+offset*beat+.024,i?.063:.079,.11))
   if(bar%4===0)note(melody[0][1]+12,next+.052,.017,.38,'bell')
   bar=(bar+1)%score.length
   next+=4*beat
  }
 }
 return {schedule,volume}
}

export function attachMusic(button){
 const dock=button.cloneNode(true)
 dock.id='musicDock'
 dock.className='motion'
 dock.style.cssText='left:14px;right:auto;width:auto;padding:0 14px;opacity:1;pointer-events:auto'
 document.body.append(dock)
 let ctx,player,timer,stop,enabled=false
 function display(){
  dock.hidden=scrollY<innerHeight*.35
  for(const control of [button,dock]){
   control.setAttribute('aria-pressed',String(enabled))
   control.lastElementChild.textContent=enabled?'Sound on':'Sound off'
  }
 }
 function update(){
  clearTimeout(stop)
  clearInterval(timer)
  if(!ctx)return
  const playing=enabled&&!document.hidden
  player.volume.gain.setTargetAtTime(playing?.65:0,ctx.currentTime,playing?.09:.045)
  if(playing){
   ctx.resume().catch(()=>{enabled=false;display();update()})
   player.schedule()
   timer=setInterval(player.schedule,350)
  }else stop=setTimeout(()=>ctx.suspend(),300)
 }
 button.onclick=dock.onclick=()=>{
  if(!ctx){
   ctx=new AudioContext()
   player=ensemble(ctx)
  }
  enabled=!enabled
  display();update()
 }
 addEventListener('scroll',()=>{dock.hidden=scrollY<innerHeight*.35},{passive:true})
 document.addEventListener('visibilitychange',update)
 display()
}
