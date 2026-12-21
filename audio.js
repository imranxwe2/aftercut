import {Input,BlobSource,ALL_FORMATS,AudioBufferSink} from 'mediabunny'

const rate=16000
// Decode progressively on browsers with WebCodecs. Bound the whole-file fallback.
async function* sources(file,signal){
  const input=new Input({source:new BlobSource(file),formats:ALL_FORMATS})
  let started=false
  try{
    const track=await input.getPrimaryAudioTrack()
    if(!track)return
    if(await track.canDecode()){
      for await(const {buffer} of new AudioBufferSink(track).buffers()){
        signal.throwIfAborted()
        started=true
        yield buffer
      }
      if(started)return
    }
  }catch(e){if(started||signal.aborted)throw e}
  finally{input.dispose()}
  if(file.size>96*1024*1024)throw Error('Unsupported audio codec')
  yield await new OfflineAudioContext(1,1,rate).decodeAudioData(await file.arrayBuffer())
}

async function at16k(pcm,hz){
  if(hz===rate)return pcm.slice()
  const ctx=new OfflineAudioContext(1,Math.ceil(pcm.length*rate/hz),rate)
  const src=ctx.createBufferSource()
  src.buffer=ctx.createBuffer(1,pcm.length,hz)
  src.buffer.copyToChannel(pcm,0)
  src.connect(ctx.destination)
  src.start()
  return (await ctx.startRendering()).getChannelData(0).slice()
}

async function* segments(file,signal){
  let mono,used=0,hz=0
  for await(const buffer of sources(file,signal)){
    if(!mono){
      hz=buffer.sampleRate
      mono=new Float32Array(hz*26)
    }
    if(buffer.sampleRate!==hz)throw Error('Audio format changed')
    for(let offset=0;offset<buffer.length;){
      const length=Math.min(buffer.length-offset,mono.length-used)
      for(let c=0;c<buffer.numberOfChannels;c++){
        const samples=buffer.getChannelData(c)
        for(let i=0;i<length;i++)mono[used+i]+=samples[offset+i]/buffer.numberOfChannels
      }
      used+=length
      offset+=length
      if(used===mono.length){
        yield await at16k(mono,hz)
        used=0
        mono.fill(0)
      }
    }
  }
  if(used)yield await at16k(mono.subarray(0,used),hz)
}

function recognize(worker,pcm,signal,notify){
  return new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>done(null,Error('Transcription timed out')),180000)
    const abort=()=>done(null,signal.reason)
    function done(text,error){
      clearTimeout(timer)
      signal.removeEventListener('abort',abort)
      error?reject(error):resolve(text)
    }
    signal.addEventListener('abort',abort,{once:true})
    worker.onmessage=({data})=>{
      if(data.running)return notify()
      if(data.failed)return done(null,Error('Speech recognition failed'))
      done(data.text)
    }
    worker.onerror=()=>done(null,Error('Speech worker unavailable'))
    worker.postMessage(pcm,[pcm.buffer])
  })
}
export async function transcribe(file,signal,report){
  let worker,elapsed=0
  const parts=[]
  try{
    for await(const pcm of segments(file,signal)){
      signal.throwIfAborted()
      elapsed+=pcm.length/rate
      if(pcm.length<rate*.25||!pcm.some(x=>Math.abs(x)>.005))continue
      if(!worker){
        report('Preparing speech recognition…')
        worker=new Worker('/speech/speech-worker.js',{type:'module'})
      }
      const line=await recognize(worker,pcm,signal,()=>report('Transcribing audio · '+Math.round(elapsed)+'s'))
      const cleaned=line.replace(/\[(?:music|silence|applause|noise|inaudible)\]|[♪♫]/gi,'').trim()
      if(cleaned && !/^(?:thanks? for watching|thank you for watching|subscribe|subtitles by .+|\(music\))[.! ]*$/i.test(cleaned) && cleaned!==parts.at(-1))parts.push(cleaned)
    }
    return {text:parts.join(' '),status:parts.length?'Speech analyzed':elapsed?'No speech detected':'No audio track'}
  }finally{worker?.terminate()}
}
