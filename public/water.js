// A damped height field. Only the light reflected by the surface is drawn.
export function water(pause){
 const canvas=document.createElement('canvas')
 canvas.className='water'
 canvas.setAttribute('aria-hidden','true')
 const ctx=canvas.getContext('2d',{alpha:true})
 if(!ctx)return
 document.body.prepend(canvas)
 const motion=matchMedia('(prefers-reduced-motion: reduce)')
 let w,h,height,previous,speed,image,frame=0,last=0,end=0,paint=0
 let x=innerWidth*.5,y=innerHeight*.6,fromX=x,fromY=y,force=0,lastMove=0,sy=scrollY
 function reset(){
  cancelAnimationFrame(frame)
  frame=force=0
  height=previous=speed=image=null
  canvas.width=canvas.height=1
 }
 function init(){
  const cell=Math.max(3,Math.sqrt(innerWidth*innerHeight/95000))
  w=canvas.width=Math.max(4,Math.ceil(innerWidth/cell))
  h=canvas.height=Math.max(4,Math.ceil(innerHeight/cell))
  height=new Float32Array(w*h)
  previous=new Float32Array(w*h)
  speed=new Float32Array(w*h)
  image=ctx.createImageData(w,h)
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   // Vary the depth slightly so the crest bends as it travels.
   speed[j*w+i]=.39+.035*Math.sin(i*.12+j*.08)+.031*Math.cos(j*.17-i*.04)
  }
 }
 function excite(strength){
  if(document.hidden||motion.matches||document.body.classList.contains('paused'))return
  force=Math.min(1,force+strength)
  end=performance.now()+2300
  if(!frame){last=performance.now()-10;frame=requestAnimationFrame(draw)}
 }
 function wake(){
  const dx=(x-fromX)*w/innerWidth,dy=(y-fromY)*h/innerHeight
  const n=Math.min(60,Math.max(1,Math.ceil(Math.hypot(dx,dy)/3)))
  for(let k=0;k<n;k++){
   const cx=x*w/innerWidth-dx*k/n,cy=y*h/innerHeight-dy*k/n
   for(let j=Math.max(1,Math.floor(cy)-9);j<=Math.min(h-2,cy+9);j++)
    for(let i=Math.max(1,Math.floor(cx)-9);i<=Math.min(w-2,cx+9);i++){
     const t=1-((i-cx)**2+(j-cy)**2)/81
     if(t>0)height[j*w+i]+=force*t*t*t*(n===1?1.3:.49)
    }
  }
  fromX=x;fromY=y;force=0
 }
 function step(){
  for(let j=1;j<h-1;j++)for(let i=j*w+1;i<(j+1)*w-1;i++){
   const v=height[i]
   const laplace=height[i-1]+height[i+1]+height[i-w]+height[i+w]-4*v
   previous[i]=v+.976*(v-previous[i])+speed[i]*laplace
  }
  const tmp=previous;previous=height;height=tmp
 }
 function draw(time){
  if(time>=end||motion.matches||document.body.classList.contains('paused'))return reset()
  // Keep ripple work independent of the display refresh rate.
  if(time-paint<30){frame=requestAnimationFrame(draw);return}
  paint=time
  if(!height)init()
  if(force)wake()
  last=Math.max(last,time-42)
  while(time-last>=14){step();last+=14}
  const pixels=image.data,fade=Math.min(1,(end-time)/650)
  for(let i=w+1;i<height.length-w-1;i++){
   const a=height[i+1]-height[i-1],b=height[i+w]-height[i-w]
   const light=-.55*a-.83*b
   const slope=a*a+b*b
   const shine=Math.min(1,Math.max(0,light*2.8))
   const p=4*i
   pixels[p]=light>0?70+151*shine:2
   pixels[p+1]=light>0?162+80*shine:15
   pixels[p+2]=light>0?255:45
   pixels[p+3]=fade*Math.min(118,260*Math.abs(light)+110*slope)
  }
  ctx.putImageData(image,0,0)
  frame=requestAnimationFrame(draw)
 }
 function move(e){
  if(!e.isPrimary)return
  const distance=Math.hypot(e.clientX-x,e.clientY-y)
  x=e.clientX;y=e.clientY
  if(e.timeStamp-lastMove>130||e.type==='pointerdown'){fromX=x;fromY=y}
  lastMove=e.timeStamp
  excite(e.type==='pointerdown'?1:Math.min(.85,.12+distance/50))
 }
 addEventListener('pointermove',move,{passive:true})
 addEventListener('pointerdown',move,{passive:true})
 addEventListener('scroll',()=>{
  const delta=scrollY-sy;sy=scrollY
  if(!force){fromX=x;fromY=y+Math.max(-45,Math.min(45,delta))}
  excite(Math.min(.86,Math.abs(delta)/55))
 },{passive:true})
 addEventListener('resize',reset)
 document.addEventListener('visibilitychange',reset)
 motion.addEventListener('change',reset)
 pause.addEventListener('click',reset)
}
