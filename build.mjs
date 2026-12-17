import {mkdirSync,copyFileSync,readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import './public/schema.js'
import './seed.mjs'

// Only these assets may be served directly by the CDN. HTML uses server-side metadata.
const assets=[
 'app.js','copy.js','experience.css','experience.js','intro.js','logo.png','manrope-license.txt',
 'manrope.woff2','mono-license.txt','mono.woff2','music.js','portal.css','portal.js','schema.js',
 'sculptures.js','style.css','summit.png','mark.webp','summit.webp','three-license.txt','three.core.js','three.module.js','ui.js','water.js'
]
// Version the whole module graph together, including relative imports and CSS URLs.
const hash=createHash('sha256')
for(const name of assets)hash.update(name).update(readFileSync('public/'+name))
const prefix='/assets/'+hash.digest('hex').slice(0,20)
mkdirSync('dist'+prefix,{recursive:true})
for(const name of assets){
 copyFileSync('public/'+name,'dist/'+name)
 if(name!=='summit.png')copyFileSync('public/'+name,'dist'+prefix+'/'+name)
}
mkdirSync('generated',{recursive:true})
const template=readFileSync('public/index.html','utf8')
writeFileSync('generated/template.json',JSON.stringify({html:template,prefix}))
console.log('Prepared '+assets.length+' public assets')
