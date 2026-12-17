import * as T from './three.module.js'
const pi=Math.PI, tau=pi*2
// A panoramic studio with soft boxes and coloured strips, reflected by the metal.
export function studio(scene){
 const c=document.createElement('canvas')
 c.width=512;c.height=256
 const g=c.getContext('2d')
 g.scale(.5,.5)
 const sky=g.createLinearGradient(0,0,0,512)
 for(const [stop,color] of [[0,'#d4ebff'],[.23,'#5178be'],[.46,'#142052'],[.51,'#021337'],[.54,'#8cb6ff'],[.67,'#09234e'],[1,'#172342']])sky.addColorStop(stop,color)
 g.fillStyle=sky;g.fillRect(0,0,1024,512)
 for(let i=0;i<9;i++){
 g.fillStyle=['#ffffff','#030c20','#308aff'][i%3]
 g.fillRect(i*114,50+(i%4)*33,i%3===0?72:23,218)
 }
 const map=new T.CanvasTexture(c);map.mapping=T.EquirectangularReflectionMapping;map.colorSpace=T.SRGBColorSpace
 scene.environment=map;scene.environmentIntensity=1.65
 for(const [x,y,z,color,intensity] of [[2,4,4,0xe6f6ff,3],[-3,1,-2,0x64c7ff,5],[2,-3,1,0x226aff,2]]){
 const light=new T.DirectionalLight(color,intensity);light.position.set(x,y,z);scene.add(light)
 }
}
const silver=new T.MeshStandardMaterial({color:0xbddeff,metalness:.94,roughness:.14})
const blue=new T.MeshStandardMaterial({color:0x256ce6,metalness:.82,roughness:.19})
const light=new T.MeshBasicMaterial({color:0xb9edff})
const edge=new T.LineBasicMaterial({color:0x8ad8ff,transparent:true,opacity:.55})
const gem=new T.ShaderMaterial({
 vertexShader:`varying vec3 n,p;void main(){p=(modelViewMatrix*vec4(position,1.)).xyz;n=normalMatrix*normal;gl_Position=projectionMatrix*vec4(p,1.);}`,
 fragmentShader:`varying vec3 n,p;
 float facet(vec3 q){return abs(sin(q.x*6.+sin(q.z*3.))*cos(q.y*5.+q.x));}
 void main(){vec3 N=normalize(n),V=normalize(-p),R=reflect(-V,N),Q=refract(-V,N,.7);
 float f=pow(1.-abs(dot(N,V)),2.5);
 float s=facet(Q*2.+p*.56);
 vec3 ice=mix(vec3(.002,.018,.12),vec3(.14,.53,.98),s*s);
 ice+=pow(facet(R),6.)*.69+f*vec3(.46,.82,1.)+smoothstep(.87,.98,R.y);
 gl_FragColor=vec4(ice,1.);
 #include <colorspace_fragment>
 }`})
function mesh(root,geo,mat,x=0,y=0,z=0){
 const obj=new T.Mesh(geo,mat);obj.position.set(x,y,z);root.add(obj);return obj
}
const ball=(root,r,mat,x,y,z)=>mesh(root,new T.SphereGeometry(r,24,16),mat,x,y,z)
function hoop(root,r,w,mat,x=0,y=0,z=0){
 const h=mesh(root,new T.TorusGeometry(r,w,10,112),mat)
 h.rotation.set(x,y,z);return h
}
function cut(root,geo,x=0,y=0,z=0){
 const m=mesh(root,geo,gem,x,y,z)
 m.add(new T.LineSegments(new T.EdgesGeometry(geo),edge));return m
}
function helix(root,path,r,mat){
 const curve=new T.CatmullRomCurve3(Array.from({length:101},(_,i)=>new T.Vector3(...path(i/100))))
 return mesh(root,new T.TubeGeometry(curve,160,r,10),mat)
}
function repeat(n,callback){for(let i=0;i<n;i++)callback(i,i*tau/n)}
export function astrolabe(){
 const root=new T.Group()
 hoop(root,1.115,.013,silver)
 hoop(root,1.145,.004,light)
 hoop(root,1.22,.006,blue)
 const marks=new T.InstancedMesh(new T.BoxGeometry(.008,.04,.012),silver,120)
 const dummy=new T.Object3D()
 repeat(120,(i,a)=>{
 dummy.position.set(-1.18*Math.sin(a),1.18*Math.cos(a),0);dummy.rotation.z=a;dummy.scale.y=i%5? .45:1.6;dummy.updateMatrix();marks.setMatrixAt(i,dummy.matrix)
 })
 root.add(marks)
 repeat(4,(i,a)=>{const crystal=cut(root,new T.OctahedronGeometry(.068),1.18*Math.cos(a),1.18*Math.sin(a));crystal.scale.y=1.65;crystal.rotation.z=a-pi/2})
 return root
}
export function sculpture(kind){
 const root=new T.Group(),rotor=new T.Group()
 root.add(rotor)
 let animate=()=>{}
 if(kind==='domains'){
 // Orbital instruments
 cut(rotor,new T.IcosahedronGeometry(.71,1))
 repeat(3,(i,a)=>{
 const frame=new T.Group();rotor.add(frame);frame.rotation.set(.9,.45,a,'ZXY')
 hoop(frame,1.15,.032,silver);hoop(frame,1.21,.008,light)
 ball(frame,.106,blue,1.15,0,0);ball(frame,.056,light,-1.15,0,0)
 })
 animate=t=>rotor.children.slice(1).forEach((f,i)=>f.rotation.z=t*.18+i*tau/3)
 }else if(kind==='opportunities'){
 repeat(7,(i,a)=>{
 const r=i===0?0:.55
 const group=new T.Group();rotor.add(group)
 group.rotation.set(0,a,i===0?0:-.3,'YXZ');group.position.set(r*Math.cos(a),i===0?0:-.33,-r*Math.sin(a))
 const length=i===0?1.65:.66+.32*Math.sin(i*2.2)
 const body=new T.LatheGeometry([new T.Vector2(0,-length*.65),new T.Vector2(.32,-length*.35),new T.Vector2(.32,length*.38),new T.Vector2(0,length*.76)],6)
 const flat=body.toNonIndexed();flat.computeVertexNormals();body.dispose();cut(group,flat)
 })
 hoop(root,1.25,.012,silver,1.3,.2).position.y=-.25
 animate=t=>rotor.children.forEach((c,i)=>c.position.y=(i?-.33:0)+Math.sin(t*1.4+i)*.09)
 }else if(kind==='team'){
 for(const sign of [-1,1])helix(rotor,u=>[sign*.59*Math.cos(u*8),u*2.32-1.16,sign*.59*Math.sin(u*8)],.085,sign>0?silver:blue)
 repeat(16,i=>{
 const a=i*8/15,y=i*2.32/15-1.16
 mesh(rotor,new T.CylinderGeometry(.024,.024,1.16,10),silver,0,y).rotation.set(0,-a,pi/2,'YXZ')
 for(const sign of [-1,1])ball(rotor,.108,i%3?silver:light,sign*.59*Math.cos(a),y,sign*.59*Math.sin(a))
 })
 root.rotation.z=-.42
 }else if(kind==='achievements'){
 const profile=[[0,-1.13],[.71,-1.13],[.71,-.93],[.6,-.89],[.6,-.82],[.32,-.75],[.13,-.62],[.1,-.31],[.18,-.2],[.42,-.08],[.58,.12],[.71,.45],[.79,.96],[.73,.96],[.68,.45],[.43,.05],[0,-.07]]
 mesh(rotor,new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),96),silver)
 for(const s of [-1,1])helix(rotor,u=>[s*(.52+.22*u+.4*Math.sin(u*pi)),.02+.8*u,0],.054,silver)
 hoop(rotor,.79,.035,light,pi/2).position.y=.95
 hoop(rotor,.7,.025,blue,pi/2).position.y=-1
 cut(rotor,new T.OctahedronGeometry(.21),0,.48,.7)
 }else if(kind==='steps'||kind==='projects'){
 repeat(5,i=>{
 const plate=mesh(rotor,new T.BoxGeometry(1.42,.16,1.42),i%2?silver:blue,0,(i-2)*.43)
 plate.add(new T.LineSegments(new T.EdgesGeometry(plate.geometry),edge))
 })
 animate=t=>rotor.children.forEach((c,i)=>c.rotation.y=i*.23+Math.sin(t+i*.66)*.35)
 root.rotation.x=.42
 }else if(kind==='news'||kind==='contact'||kind==='organisers'){
 ball(rotor,.84,blue)
 const globe=new T.LineSegments(new T.WireframeGeometry(new T.IcosahedronGeometry(.87,3)),edge)
 rotor.add(globe)
 repeat(4,(i,a)=>{hoop(rotor,1.15,.015,silver,a,.5,a);ball(rotor,.058,light,.81*Math.sin(a),.3,.81*Math.cos(a))})
 }else if(kind==='join'||kind==='policies'){
 cut(rotor,new T.OctahedronGeometry(.81)).scale.y=1.45
 const frame=astrolabe();rotor.add(frame)
 animate=t=>{frame.rotation.z=t*.35;frame.rotation.y=Math.sin(t*.5)*.45}
 }else{
 mesh(rotor,new T.TorusKnotGeometry(.71,.205,256,28,2,3),silver)
 mesh(rotor,new T.TorusKnotGeometry(.71,.212,160,6,2,3),new T.MeshBasicMaterial({wireframe:true,color:0x70bbff,transparent:true,opacity:.12}))
 cut(rotor,new T.IcosahedronGeometry(.31))
 }
 root.userData.tick=(time,angle)=>{rotor.rotation.y=angle;animate(time)}
 return root
}
