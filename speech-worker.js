import {env,pipeline} from '@huggingface/transformers'

// Only same-origin model files. Keep inference off the UI thread.
env.allowRemoteModels=false
env.allowLocalModels=true
env.localModelPath='/speech/'
env.backends.onnx.wasm.numThreads=1
env.backends.onnx.wasm.proxy=false
env.backends.onnx.wasm.wasmPaths={wasm:new URL('/speech/ort-wasm-simd-threaded.wasm',self.location.href).href}
let recognize,language
self.onmessage=async({data})=>{
  try {
    if(!recognize){
      recognize=await pipeline('automatic-speech-recognition','tiny',{device:'wasm',dtype:'q8'})
    }
    self.postMessage({running:true})
    // Detect language from the first spoken segment instead of forcing English.
    if(!language){
      const {input_features}=await recognize.processor(data)
      const config=recognize.model.generation_config
      const tokens=await recognize.model.generate({inputs:input_features,decoder_input_ids:[config.decoder_start_token_id],max_new_tokens:1})
      const code=Number(tokens.data.at(-1))
      language=Object.entries(config.lang_to_id).find(([,id])=>id===code)?.[0].slice(2,-2)
    }
    const {text}=await recognize(data,{language:language||'en',task:'transcribe',max_new_tokens:160,do_sample:false})
    self.postMessage({text:text.trim()})
  } catch(error){
    console.warn('Speech engine unavailable',error.message)
    self.postMessage({failed:true})
  }
}
