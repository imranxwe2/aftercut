import {build} from 'esbuild'
import {mkdir,copyFile,writeFile,stat} from 'node:fs/promises'
const dest='public/speech/'
await mkdir(dest+'tiny/onnx',{recursive:true})
const weights=['config.json','generation_config.json','preprocessor_config.json','tokenizer.json','tokenizer_config.json','onnx/decoder_model_merged_quantized.onnx','onnx/encoder_model_quantized.onnx']
const root='https://huggingface.co/onnx-community/whisper-tiny/resolve/ff4177021cc41f7db950912b73ea4fdf7d01d8e7/'
await Promise.all(weights.map(async name=>{
  const path=dest+'tiny/'+name
  if((await stat(path).catch(()=>null))?.size)return
  for(let i=0;i<3;i++){
    try{
      const response=await fetch(root+name+'?download=true',{signal:AbortSignal.timeout(90000)})
      if(!response.ok)throw Error(name+' '+response.status)
      const data=Buffer.from(await response.arrayBuffer())
      if(name.endsWith('json'))JSON.parse(data)
      else if(data.length<1000000)throw Error('Missing weights')
      await writeFile(path,data)
    }catch(e){if(i===2)throw e}
    if((await stat(path).catch(()=>null))?.size)return
  }
}))
const wasm='ort-wasm-simd-threaded.wasm'
await copyFile('node_modules/onnxruntime-web/dist/'+wasm,dest+wasm)
await build({entryPoints:['speech-worker.js','audio.js'],bundle:true,platform:'browser',alias:{'onnxruntime-web':'onnxruntime-web/wasm'},format:'esm',minify:true,outdir:dest})
await copyFile('node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.mjs',dest+'ort-wasm-simd-threaded.mjs')
