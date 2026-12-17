import {mkdirSync,copyFileSync,existsSync} from 'node:fs'
import './public/schema.js'
import './seed.mjs'

// Only these assets may be served directly by the CDN. HTML uses server-side metadata.
const assets=[
 'app.js','copy.js','experience.css','experience.js','intro.js','logo.png','manrope-license.txt',
 'manrope.woff2','mono-license.txt','mono.woff2','music.js','portal.css','portal.js','schema.js',
 'sculptures.js','style.css','summit.png','three-license.txt','three.core.js','three.module.js','ui.js','water.js'
]
if(!existsSync('public/index.html'))throw Error('Missing public/index.html. Include the entire public directory.')
mkdirSync('dist',{recursive:true})
for(const name of assets)copyFileSync('public/'+name,'dist/'+name)
console.log('Prepared '+assets.length+' public assets')
