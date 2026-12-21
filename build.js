import { build } from 'esbuild'
import './build-speech.js'
import { writeFile } from 'node:fs/promises'
await build({entryPoints:['vision.js'],bundle:true,format:'esm',minify:true,outfile:'public/vision.js'})
// Combine the small MobileNet weights into one cacheable mobile download.
const root='https://storage.googleapis.com/tfjs-models/tfjs/mobilenet_v1_0.25_224/'
async function read(path){
  for(let i=0;i<3;i++){
    const r=await fetch(root+path,{signal:AbortSignal.timeout(15000)})
    if(r.ok) return Buffer.from(await r.arrayBuffer())
  }
  throw Error('Cannot fetch '+path)
}
const model=JSON.parse(await read('model.json'))
const parts=model.weightsManifest.flatMap(g=>g.paths)
const data=[]
for(let i=0;i<parts.length;i+=8) data.push(...await Promise.all(parts.slice(i,i+8).map(read)))
const weights=model.weightsManifest.flatMap(g=>g.weights)
model.weightsManifest=[{paths:['weights.bin'],weights}]
await writeFile('public/weights.bin',Buffer.concat(data))
await writeFile('public/model.json',JSON.stringify(model))
