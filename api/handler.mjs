import {get,put,head,BlobNotFoundError,BlobPreconditionFailedError} from '@vercel/blob'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync,writeFileSync,unlinkSync} from 'node:fs'
import {randomUUID,scryptSync} from 'node:crypto'
import {setTimeout as delay} from 'node:timers/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {application} from '../application.mjs'

const env=process.env
const secret=env.ADMIN_PASSWORD
const salt=randomUUID()
const owner=secret?.length>=16?{salt,digest:scryptSync(secret,salt,32)}:null
const key='data/elite-v1.sqlite'
const access='private'
const configured=owner&&(env.BLOB_STORE_ID||env.BLOB_READ_WRITE_TOKEN)
// Vercel serves the public assets from dist. HTML and discovery files need no database reads.
const pages=application(new DatabaseSync(':memory:'),true,owner,'no-writes',JSON.parse(readFileSync('generated/template.json','utf8')))
function error(res,status,message){
 res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'})
 res.end(JSON.stringify({error:message}))
}

export default async function handler(req,res){
 const host=req.headers.host
 if(!host||!/^[a-z0-9.-]+(:[0-9]+)?$/i.test(host))return error(res,400,'Invalid host')
 const origin='https://'+host
 const path=new URL(req.url,origin).pathname
 if(!path.startsWith('/api/'))return pages.handle(req,res,origin)
 if(!configured){
  if(env.VERCEL_ENV==='production')return error(res,503,'Production storage is not configured.')
  if(req.method==='GET'&&path==='/api/site')return pages.handle(req,res,origin)
  return error(res,503,'Account and submission services require production storage.')
 }
 if(!['GET','POST'].includes(req.method))return error(res,405,'Method not allowed')
 let body=''
 if(req.method==='POST'){
  if(req.headers.origin!==origin)return error(res,403,'Access denied')
  req.setEncoding('utf8')
  for await(const chunk of req){
   body+=chunk
   if(body.length>280000)return error(res,413,'Submission too long')
  }
 }
 try{
  for(let attempt=0;attempt<5;attempt++){
   // Immediate writes can still see the previous version. Re-read on each
   // conflict, allowing time for metadata to settle without a busy loop.
   if(attempt)await delay(300*2**(attempt-1)+Math.random()*160)
   // Read the storage API's version before fetching bytes. HTTP response
   // ETags may be transformed by the delivery layer.
   let version
   if(req.method==='POST'){
    try{version=(await head(key)).etag}
    catch(e){if(!(e instanceof BlobNotFoundError))throw e}
   }
   const current=await get(key,{access,useCache:false})
   const file=join(tmpdir(),randomUUID()+'.sqlite')
   let db
   try{
    if(current){
     if(current.statusCode!==200)throw Error('Invalid snapshot')
     const bytes=Buffer.from(await new Response(current.stream).arrayBuffer())
     if(!bytes.length)throw Error('Empty snapshot')
     writeFileSync(file,bytes,{mode:0o600,flag:'wx'})
    }
    db=new DatabaseSync(file)
    const {handle,dirty}=application(db,true,owner,secret)
    // Hold the response (including cookies and temporary credentials) until commit.
    const headers={}
    let result,status
    const pending={
     setHeader(k,v){headers[k]=v},
     writeHead(code,extra){status=code;Object.assign(headers,extra)},
     end(value){result=value}
    }
    await handle(req,pending,origin,body)
    const changed=status<500&&dirty()
    db.close();db=null
    if(changed){
     if(current&&!version)continue
     const options=current?{allowOverwrite:true,ifMatch:version}:{allowOverwrite:false}
     try{
      await put(key,readFileSync(file),{access,addRandomSuffix:false,...options})
     }catch(e){
      if(e instanceof BlobPreconditionFailedError||(!current&&/already exists/i.test(e.message)))continue
      throw e
     }
    }
    res.writeHead(status,headers)
    return res.end(result)
   }finally{
    db?.close()
    try{unlinkSync(file)}catch(e){if(e.code!=='ENOENT')console.error('Snapshot cleanup failed',e.code)}
   }
  }
  return error(res,409,'Concurrent updates. Please retry.')
 }catch(e){
  console.error('Storage request failed',e.name,e.code)
  if(!res.headersSent)error(res,503,'Storage temporarily unavailable. Please retry.')
 }
}
