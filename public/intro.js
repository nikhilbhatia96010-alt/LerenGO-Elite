// Keep the landscape in viewport coordinates throughout the handoff.
const root=document.querySelector('.hero'),stage=document.querySelector('.stage'),skip=document.querySelector('#skip')
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
const clamp=n=>Math.max(0,Math.min(1,n))
const smooth=n=>{const p=clamp(n);return p*p*(3-2*p)}
let progress=0,previousY=-1
function syncScroll(){
 const y=clamp(scrollY/(root.offsetHeight*1.12))*1.12
 if(y===previousY)return
 previousY=y
 progress=reduced?0:clamp(y/1.12)
 root.style.setProperty('--travel',progress)
 root.style.setProperty('--lift',smooth((progress-.34)/.54))
 document.body.style.setProperty('--world',smooth((y-(reduced?0:.55))/.26))
 document.body.style.setProperty('--blend',smooth(y/(reduced?.85:1.08)))
}
addEventListener('scroll',syncScroll,{passive:true})
addEventListener('resize',syncScroll)
syncScroll()
const image=new Image();image.src=new URL('./logo.png',import.meta.url)
const replay=document.querySelector('#replay'),sound=document.querySelector('#sound')
import('./music.js').then(({attachMusic})=>attachMusic(sound))
const finish=()=>{root.classList.remove('forming');skip.hidden=true}
replay.onclick=()=>location.reload()
const start=performance.now()
let stopped=reduced||!!location.hash
if(!stopped){root.classList.add('forming');skip.hidden=false}
skip.onclick=()=>{stopped=true;finish()}
const timeout=setTimeout(()=>{stopped=true;finish()},2100)
async function setup(){
 if(!window.WebGL2RenderingContext){finish();replay.hidden=true;return}
 const [T]=await Promise.all([import('./three.module.js'),image.decode()])
 const src=document.createElement('canvas');src.width=480;src.height=620
 const ctx=src.getContext('2d');ctx.drawImage(image,221,163,480,620,0,0,480,620)
 const pixels=ctx.getImageData(0,0,480,620).data
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true})
 stage.append(renderer.domElement)
 const camera=new T.PerspectiveCamera(54,1,.1,100),scene=new T.Scene(),group=new T.Group()
 scene.add(group);camera.position.z=4.25
 const stars=new T.BufferGeometry(),coords=[]
 for(let i=0;i<520;i++){
 const a=Math.random()*Math.PI*2,r=1+Math.random()*1.5
 coords.push(Math.cos(a)*r,Math.sin(a)*r,Math.random()*4-2)
 }
 stars.setAttribute('position',new T.Float32BufferAttribute(coords,3))
 const lights=new T.Points(stars,new T.PointsMaterial({size:.01,color:0x9ddcff,transparent:true,opacity:.8}))
 scene.add(lights)
 function resize(){const size=Math.ceil(stage.clientWidth*1.8);renderer.setPixelRatio(Math.min(devicePixelRatio,1.5,1000/size));renderer.setSize(size,size,false)}
 resize();addEventListener('resize',resize)
 const texture=new T.CanvasTexture(src);texture.colorSpace=T.SRGBColorSpace
 const geo=new T.PlaneGeometry(1.55,2,160,207),v=geo.attributes.position
 const curve=x=>.082*(1-x*x),thickness=.068
 const pos=[],scatter=[],colors=[]
 for(let i=0;i<v.count;i++){
 const x=v.getX(i),y=v.getY(i),index=4*(Math.min(619,Math.round((1-y)*310))*480+Math.min(479,Math.round((x/1.55+.5)*480)))
 const c=pixels[index]/255
 v.setZ(i,curve(x))
 if(c<.18)continue
 pos.push(x,y,v.getZ(i)+.01)
 const a=Math.random()*Math.PI*2,r=1+Math.random()*3
 scatter.push(r*Math.cos(a),r*Math.sin(a),Math.random()*5-3)
 colors.push(c*.8,c,1)
 }
 // Trace the silhouette at subpixel crossings and connect the two faces.
 const sides=[],w=src.width,h=src.height
 const sample=(x,y)=>pixels[4*(x+y*w)]-44
 function wall([x,y],[u,v]){
 const a=[x,y,curve(x)],b=[u,v,curve(u)]
 const c=[x,y,a[2]-thickness],d=[u,v,b[2]-thickness]
 sides.push(...a,...b,...c,...c,...b,...d)
 }
 for(let y=0;y<h-1;y++)for(let x=0;x<w-1;x++){
 const a=sample(x,y),b=sample(x+1,y),c=sample(x+1,y+1),d=sample(x,y+1)
 if(Math.max(a,b,c,d)<0||Math.min(a,b,c,d)>=0)continue
 const hits=[],hit=(dx,dy)=>hits.push([((x+dx+.5)/w-.5)*1.55,1-(y+dy+.5)/h*2])
 if((a<0)!==(b<0))hit(a/(a-b),0)
 if((b<0)!==(c<0))hit(1,b/(b-c))
 if((d<0)!==(c<0))hit(d/(d-c),1)
 if((a<0)!==(d<0))hit(0,a/(a-d))
 for(let i=0;i<hits.length;i+=2)wall(hits[i],hits[i+1])
 }
 const rimGeo=new T.BufferGeometry()
 rimGeo.setAttribute('position',new T.Float32BufferAttribute(sides,3))
 rimGeo.computeVertexNormals()
 const rim=new T.Mesh(rimGeo,new T.MeshPhongMaterial({color:0x7995bd,specular:0xffffff,shininess:24,side:T.DoubleSide,transparent:true,opacity:0}))
 group.add(rim)
 scene.add(new T.HemisphereLight(0xe8f6ff,0x426496,1.85))
 const key=new T.DirectionalLight(0xdaf1ff,2.3)
 key.position.set(-3,4,3);scene.add(key)
 const surface=new T.ShaderMaterial({transparent:true,uniforms:{tex:{value:texture},reveal:{value:0},time:{value:0}},
 vertexShader:`varying vec2 coord;void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`uniform sampler2D tex;uniform float reveal,time;varying vec2 coord;
 void main(){vec3 c=texture2D(tex,coord).rgb;if(c.r<.025)discard;float a=smoothstep(.025,.042,c.r);
 float beam=exp(-130.*pow(abs(coord.x+.35*coord.y-mod(time*.32,3.)+.4),2.));
 gl_FragColor=vec4(c*1.15+vec3(.55,.76,1.)*beam*.45,a*reveal);
 #include <colorspace_fragment>
 }`})
 // The curved face only varies along X. Keep the dense grid for the intro particles.
 const face=new T.PlaneGeometry(1.55,2,80,1),vertices=face.attributes.position
 for(let i=0;i<vertices.count;i++)vertices.setZ(i,curve(vertices.getX(i)))
 const solid=new T.Mesh(face,surface);group.add(solid)
 const reverse=new T.Mesh(face,surface.clone());reverse.material.side=T.BackSide
 reverse.material.uniforms=surface.uniforms;reverse.position.z=-thickness;group.add(reverse)
 const wire=new T.Mesh(geo,new T.ShaderMaterial({transparent:true,wireframe:true,uniforms:{tex:{value:texture},alpha:{value:0}},vertexShader:surface.vertexShader,fragmentShader:`uniform sampler2D tex;uniform float alpha;varying vec2 coord;void main(){gl_FragColor=vec4(.52,.8,1.,smoothstep(.022,.12,texture2D(tex,coord).r)*alpha);}`}))
 group.add(wire)
 const cloud=new T.BufferGeometry(),points=new T.Float32BufferAttribute(scatter,3)
 cloud.setAttribute('position',points);cloud.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 const dust=new T.Points(cloud,new T.PointsMaterial({size:.012,vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
 dust.frustumCulled=false;group.add(dust)
 let begin=performance.now(),mx=0,my=0,done=false
 root.onpointermove=e=>{mx=e.clientX/innerWidth-.5;my=e.clientY/innerHeight-.5}
 clearTimeout(timeout)
 function complete(){done=true;finish();dust.visible=wire.visible=false;surface.uniforms.reveal.value=1}
 skip.onclick=complete
 if(stopped||begin-start>1200)complete()
 replay.onclick=()=>{
 window.scrollTo({top:0,behavior:'instant'})
 done=false;begin=performance.now();root.classList.add('forming');skip.hidden=false;dust.visible=wire.visible=true}
 stage.classList.add('loaded')
 let last=0,spin=0,heading=0,xStart=null,still=false
 addEventListener('resize',()=>{still=false})
 stage.onpointerdown=e=>{xStart=e.clientX;stage.setPointerCapture(e.pointerId)}
 stage.onpointermove=e=>{if(xStart!==null){spin+=(e.clientX-xStart)*.019;xStart=e.clientX}}
 stage.onlostpointercapture=()=>{xStart=null;spin=Math.round(spin/(2*Math.PI))*2*Math.PI}
 function render(now){
 requestAnimationFrame(render)
 if(document.body.classList.contains("paused")||(done&&previousY>=1.12)||now-last<(done?32:22))return
 if(reduced&&done&&still&&Math.abs(spin-heading)<.001)return
 still=true
 last=now
 const t=(now-begin)/1000
 const reveal=t*1.35
 if(!done&&(reveal>=2.25||scrollY>50))complete()
 if(!done){
 let p=1-Math.pow(1-clamp(reveal/1.45),3)
 for(let i=0;i<pos.length;i++)points.array[i]=scatter[i]*(1-p)+pos[i]*p
 points.needsUpdate=true;dust.material.opacity=1-clamp((reveal-1.05)*1.55)
 wire.material.uniforms.alpha.value=clamp((reveal-.6)*3)*clamp((1.95-reveal)*2)
 surface.uniforms.reveal.value=clamp((reveal-1.12)*1.55)
 }
 const turn=smooth(progress/.92)
 heading+=(spin-heading)*(xStart===null?.13:.4)
 lights.rotation.z=reduced?0:t*.038
 group.rotation.y=heading+(done?0:(1-smooth(reveal/2))*1.8)+(reduced?0:mx*.45+Math.sin(t)*.065)+turn*Math.PI*2
 rim.material.opacity=surface.uniforms.reveal.value
 group.rotation.x=reduced?0:my*.32
 group.position.y=reduced?0:Math.sin(t*1.6)*.025
 camera.position.z=4.34-.35*Math.sin(progress*Math.PI)
 surface.uniforms.time.value=reduced?0:t
 renderer.render(scene,camera)
 }
 requestAnimationFrame(render)
}
setup().catch(error=>{console.warn('Static intro fallback',error);finish();replay.hidden=true})

