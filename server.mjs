import {resolve,relative,isAbsolute} from 'node:path'
import {createServer} from 'node:http'
import {DatabaseSync,backup} from 'node:sqlite'
import {randomBytes,scryptSync} from 'node:crypto'
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs'
import {application} from './application.mjs'
const env=process.env, prod=env.NODE_ENV==='production', port=Number(env.PORT||4181)
let origin=prod?env.SITE_URL:'http://127.0.0.1:'+port
if(prod){
 const url=URL.parse(origin)
 if(!url)throw Error('Configure SITE_URL as an HTTPS origin')
 if(url.protocol!=='https:'||url.href!==url.origin+'/'||!env.ADMIN_PASSWORD)throw Error('Set HTTPS SITE_URL and ADMIN_PASSWORD')
 origin=url.origin
}
if(prod&&(env.ADMIN_PASSWORD.length<16||env.ADMIN_PASSWORD.length>256||env.ADMIN_PASSWORD.trim()!==env.ADMIN_PASSWORD))throw Error('Invalid admin password configuration')
const dir=env.DATA_DIR||'private'
const dataPath=relative(resolve('public'),resolve(dir))
if(!isAbsolute(dataPath)&&!/^\.\.(?:[\\/]|$)/.test(dataPath))throw Error('DATA_DIR must be outside public/')
if(process.argv[2]==='backup'&&!existsSync(dir+'/elite.sqlite'))throw Error('No database to back up')
mkdirSync(dir,{recursive:true,mode:0o700})
const db=new DatabaseSync(dir+'/elite.sqlite')
if(process.argv[2]==='backup'){
 await backup(db,dir+'/backup-'+Date.now()+'.sqlite')
 db.close()
 process.exit()
}
const token=()=>randomBytes(24).toString('hex')
function adminHash(){
 let secret=env.ADMIN_PASSWORD
 if(!secret&&!prod){
 const file=dir+'/local-admin.txt'
 if(!existsSync(file))writeFileSync(file,token(),{mode:0o600,flag:'wx'})
 secret=readFileSync(file,'utf8').trim()
 }
if(!secret||secret.length<16||secret.length>256||secret.trim()!==secret)throw Error('Set an admin password of at least 16 characters.')
const salt=token()
return {salt,digest:scryptSync(secret,salt,32)}
}
const owner=adminHash()
const {handle}=application(db,prod,owner)
const server=createServer((req,res)=>handle(req,res,origin))
server.requestTimeout=30000
server.listen(port,'127.0.0.1',()=>{
 const address='http://127.0.0.1:'+server.address().port
 if(!prod)origin=address
 console.log(address)
})


