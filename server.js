import http from 'node:http'
import {readFile} from 'node:fs/promises'
import handler from './api/studio.js'

const assets={'/examples.js':'examples.js','/vision.js':'vision.js','/local.js':'local.js','/weights.bin':'weights.bin','/model.json':'model.json','/':'index.html','/app.js':'app.js','/style.css':'style.css'}
const types={'/examples.js':'text/javascript','/vision.js':'text/javascript','/local.js':'text/javascript','/weights.bin':'application/octet-stream','/model.json':'application/json','/':'text/html','/app.js':'text/javascript','/style.css':'text/css'}
http.createServer(async(req,res)=>{
  try {
    if(/^\/speech\/(?:tiny\/(?:onnx\/)?)?[\w.-]+\.(?:js|mjs|wasm|onnx|json)$/.test(req.url)){
      const mime={mjs:'text/javascript',js:'text/javascript',wasm:'application/wasm',json:'application/json',onnx:'application/octet-stream'}
      res.setHeader('Content-Type',mime[req.url.split('.').pop()])
      return res.end(await readFile(new URL('./public'+req.url,import.meta.url)))
    }
    if(req.url==='/results') req.url='/'
    if(req.url==='/speech-context.js'){
      res.setHeader('Content-Type','text/javascript')
      return res.end(await readFile(new URL('./public/speech-context.js',import.meta.url)))
    }
    if(req.url==='/api/studio'){
      let size=0
      const parts=[]
      for await(const chunk of req){
        size+=chunk.length
        if(size>3000000){res.writeHead(413);return res.end()}
        parts.push(chunk)
      }
      req.body=JSON.parse(Buffer.concat(parts).toString() || '{}')
      return await handler(req,res)
    }
    if(!Object.hasOwn(assets,req.url)){res.writeHead(404);return res.end()}
    res.setHeader('Content-Type',types[req.url]+'; charset=utf-8')
    res.end(await readFile(new URL('./public/'+assets[req.url],import.meta.url)))
  } catch {res.writeHead(400);res.end()}
}).listen(3000,'127.0.0.1',()=>console.log('http://127.0.0.1:3000'))



