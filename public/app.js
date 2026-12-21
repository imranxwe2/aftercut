const $=s=>document.querySelector(s)
for(let i=0;i<38;i++){
 const p=document.createElementNS('http://www.w3.org/2000/svg','path')
 p.setAttribute('d','M-10 '+(45+i*2.8)+' C72 '+(5+i*4.2)+' 110 '+(187-i*3.8)+' 250 104 S420 120 470 90 C570 '+(18+i*4.6)+' 615 '+(156-i*4)+' 690 '+(91-i*1.7))
 p.setAttribute('stroke','url(#g)');p.setAttribute('stroke-width','.78');p.setAttribute('opacity','.56');$('#waves').append(p)
}

const topic=$('#topic'), instructions=$('#instructions'), generate=$('#generate')
const fileInput=$('#file'), drop=$('.drop'), results=$('#results')
const modes=[...document.querySelectorAll('.tabs button')]
let mode='Film', pending, last, toastTimer
// Speech belongs to the selected clip only. Never put it in history or exports.
let transcript='',visual=''
const inferred=new Map()
function toast(text){
  $('#toast').textContent=text
  clearTimeout(toastTimer)
  toastTimer=setTimeout(()=>$('#toast').textContent='',2200)
}
function setBusy(active,label){
  for(const el of [drop,generate,$('#suggest'),...modes]) el.disabled=active
  topic.readOnly=instructions.readOnly=active
  generate.firstChild.textContent=active?label:'Generate ideas '
  generate.setAttribute('aria-busy',String(active))
}
function cancel(){
  pending?.abort()
  pending=undefined
  setBusy(false)
  $('#status').textContent=''
}
function status(text,callback,action='Cancel'){
  const line=$('#status')
  line.textContent=text
  if(callback){
    const b=document.createElement('button')
    b.textContent=action
    b.onclick=callback
    line.append(b)
  }
}
function edited(){
  if(!pending) status('')
  if(last) remember()
}
const storageKey='aftercut.workspace'
let direction=0
function remember(){
  try{sessionStorage.setItem(storageKey,JSON.stringify({last,direction,brief:signature()}))}catch{}
}
function signature(){return JSON.stringify([mode,topic.value,instructions.value])}
topic.oninput=instructions.oninput=edited
modes.forEach((b,i)=>b.onclick=()=>{
  mode=b.textContent.trim()
  modes.forEach(x=>x.setAttribute('aria-pressed',String(x===b)))
  topic.placeholder=i?'A dreamy synth track about missing the last train home…':'A lone traveler returns to a city that only appears at night…'
  edited()
})
let key='',local=false
$('#useKey').onclick=()=>{
  key=$('#key').value.trim()
  $('#key').value=''
  $('#key').placeholder=key?'Key active · Enter another to change':'Gemini API key'
  $('#useKey').textContent=key?'Update or clear':'Use key'
  local=false
  $('.access').open=false
  toast(key?'Gemini selected for this tab':'Using default provider')
}
async function fallback(action,frames){
  const {inspect,directions,draft}=await import('/local.js')
  if(action==='analyze')return inspect(mode,frames,transcript)
  if(action==='suggest')return {instructions:directions(mode,topic.value+' '+visual,transcript),local:true}
  return draft(mode,topic.value,instructions.value,transcript,visual)
}
async function request(action,frames,signal){
  if(local)return fallback(action,frames)
  const headers={'Content-Type':'application/json'}
  if(key)headers['x-gemini-key']=key
  const response=await fetch('/api/studio',{method:'POST',headers,
    body:JSON.stringify({action,mode,topic:topic.value,instructions:instructions.value,frames,transcript,visual}),
    signal:AbortSignal.any([signal,AbortSignal.timeout(62000)])})
  const data=await response.json().catch(()=>({error:'Service unavailable. Please try again.'}))
  if(data.fallback){local=true;return fallback(action,frames)}
  if(!response.ok || data.error) throw new Error(data.error||'Please try again.')
  return data
}

function waitVideo(video,event,signal){
  return new Promise((resolve,reject)=>{
    const stop=new AbortController()
    const done=error=>{
      clearTimeout(timer)
      stop.abort()
      error?reject(error):resolve()
    }
    const timer=setTimeout(()=>done(new Error('Video decoding timed out. Try a shorter MP4.')),14000)
    const opts={once:true,signal:stop.signal}
    video.addEventListener(event,()=>done(),opts)
    video.addEventListener('error',()=>done(new Error('This video cannot be read here. Try an MP4 or WebM.')),opts)
    signal.addEventListener('abort',()=>done(signal.reason),opts)
  })
}
async function sample(file,signal){
  const video=document.createElement('video')
  const url=URL.createObjectURL(file)
  video.playsInline=true
  video.muted=true
  video.preload='auto'
  try{
    const ready=waitVideo(video,'loadedmetadata',signal)
    video.src=url
    await ready
    if(!video.videoWidth||!Number.isFinite(video.duration)||!video.duration) throw new Error('Please choose a video with a readable duration.')
    const canvas=document.createElement('canvas')
    const ratio=Math.min(1,520/Math.max(video.videoWidth,video.videoHeight))
    canvas.width=Math.max(1,Math.round(video.videoWidth*ratio))
    canvas.height=Math.max(1,Math.round(video.videoHeight*ratio))
    const ctx=canvas.getContext('2d',{alpha:false})
    const frames=[],count=Math.min(10,Math.max(3,Math.ceil(video.duration/2)))
    for(let i=0;i<count;i++){
      signal.throwIfAborted()
      $('#fileinfo').textContent='Reading frame '+(i+1)+' of '+count
      const next=waitVideo(video,'seeked',signal)
      video.currentTime=video.duration*(i+.5)/count
      await next
      ctx.drawImage(video,0,0,canvas.width,canvas.height)
      const image=canvas.toDataURL('image/jpeg',.74)
      frames.push(image.length>225000?canvas.toDataURL('image/jpeg',.45):image)
      if(!i) $('#thumbnail').src=frames[0]
    }
    return frames
  }finally{
    video.removeAttribute('src')
    video.load()
    URL.revokeObjectURL(url)
  }
}
function clearClip(){
  transcript=''
  visual=''
  for(const [field,value] of inferred)if(field.value===value)field.value=''
  inferred.clear()
  $('#clip').hidden=true
  drop.hidden=false
  $('#thumbnail').removeAttribute('src')
  $('#analysis').textContent=''
  fileInput.value=''
  edited()
}
async function speechContext(file,signal){
  try{
    $('#fileinfo').textContent='Checking audio…'
    const {transcribe}=await import('/speech/audio.js')
    signal.throwIfAborted()
    const audio=await transcribe(file,signal,msg=>{
      if(!signal.aborted)$('#fileinfo').textContent=msg
    })
    // Retain context from the beginning, middle and end of longer releases.
    if(audio.text.length>24000){
      const mid=Math.floor(audio.text.length/2)
      audio.text=[audio.text.slice(0,7900),audio.text.slice(mid-3950,mid+3950),audio.text.slice(-7900)].join(' […] ')
      audio.status='Speech sampled'
    }
    return audio
  }catch{
    signal.throwIfAborted()
    return {text:'',status:'Audio unavailable · Frames only'}
  }
}
$('#remove').onclick=()=>{
  if(pending) cancel()
  clearClip()
  drop.focus()
}
async function analyze(file){
  if(!file || pending) return
  clearClip()
  if(file.type && !file.type.startsWith('video/')) return status('Choose a video file.')
  const controller=pending=new AbortController()
  drop.hidden=true
  $('#clip').hidden=false
  $('#filename').textContent=file.name
  $('#fileinfo').textContent='Reading video…'
  status('')
  setBusy(true,'Analyzing video… ')
  try{
    const frames=await sample(file,controller.signal)
    controller.signal.throwIfAborted()
    const audio=await speechContext(file,controller.signal)
    controller.signal.throwIfAborted()
    transcript=audio.text
    $('#fileinfo').textContent='Analyzing '+frames.length+' frames…'
    const data=await request('analyze',frames,controller.signal)
    if(pending!==controller) return
    visual=data.visual||data.topic
    $('#fileinfo').textContent=frames.length+' frames · '+audio.status
    const previous=topic.value
    if(!previous.trim()){topic.value=data.topic;inferred.set(topic,data.topic)}
    const line=$('#analysis')
    function offer(text,field,value){
      const btn=document.createElement('button')
      btn.textContent=text
      btn.onclick=()=>{field.value=value;btn.remove();field.focus();edited()}
      line.append(btn)
    }
    if(previous.trim()){
      line.textContent=data.topic
      offer('Add to topic',topic,(previous+'\n'+data.topic).slice(0,1800))
    }
    if(!instructions.value.trim()){instructions.value=data.instructions;inferred.set(instructions,data.instructions)}
    else offer('Use suggested instructions',instructions,data.instructions)
    edited()
  }catch(e){
    if(pending===controller){clearClip();status(e.message+' You can also enter a topic.')}
  }finally{
    if(pending===controller){pending=undefined;setBusy(false)}
  }
}
drop.onclick=()=>fileInput.click()
fileInput.onchange=()=>analyze(fileInput.files[0])
drop.ondragover=e=>{e.preventDefault();drop.classList.add('drag')}
drop.ondragleave=()=>drop.classList.remove('drag')
drop.ondrop=e=>{e.preventDefault();drop.classList.remove('drag');analyze(e.dataTransfer.files[0])}

async function run(action){
  if(pending) return
  if(!topic.value.trim()){topic.focus();return status('Enter a topic or upload a video first.')}
  const controller=pending=new AbortController()
  const suggest=action==='suggest'
  setBusy(true,suggest?'Writing instructions… ':'Creating 9 ideas… ')
  if(suggest)status('Reading your brief…',cancel)
  else {
    remember()
    openResults()
    $('#packages').hidden=$('#download').hidden=$('#notice').hidden=true
    $('#results-title').textContent='Creating your ideas…'
    $('#results-title').focus({preventScroll:true})
  }
  try{
    const data=await request(action,undefined,controller.signal)
    if(pending!==controller)return
    status('')
    if(suggest){
      const previous=instructions.value
      instructions.value=data.instructions
      if(transcript)inferred.set(instructions,data.instructions)
      instructions.focus()
      edited()
      const msg=data.local?'Local suggestion · Add a Gemini key below for AI.':'Instructions updated.'
      status(msg,previous?()=>{instructions.value=previous;edited()}:null,'Undo')
    }else{
      last={...data,brief:signature()}
      direction=0
      showResults()
    }
  }catch(e){
    if(pending===controller){
      if(!suggest){history.replaceState(null,'','/');showEditor()}
      status(e.message,()=>run(action),'Retry')
      $('#status').scrollIntoView({block:'nearest'})
    }
  }finally{
    if(pending===controller){pending=undefined;setBusy(false)}
  }
}
generate.onclick=()=>run('generate')
$('#suggest').onclick=()=>run('suggest')
history.scrollRestoration='manual'
function openResults(){
  if(location.pathname!=='/results')history.pushState({fromEditor:true},'','/results')
  document.title='Aftercut — Results'
  $('#editor').hidden=true
  results.hidden=false
  document.body.classList.add('viewing')
  window.scrollTo(0,0)
}
function showEditor(){
  if(pending)cancel()
  document.title='Aftercut — YouTube Idea Machine'
  results.hidden=true
  $('#editor').hidden=false
  $('#reopen').hidden=!last
  document.body.classList.remove('viewing')
  window.scrollTo(0,0)
}
$('#back').onclick=()=>{
  if(history.state?.fromEditor)history.back()
  else{history.replaceState(null,'','/');showEditor()}
}
$('#reopen').onclick=()=>{if(!pending)showResults()}
function route(){
  if(location.pathname==='/results' && last)showResults()
  else{
    if(location.pathname==='/results')history.replaceState(null,'','/')
    showEditor()
  }
}
window.addEventListener('popstate',route)

const groups=['familiar','creative','hybrid']
const hints=['Recognizable YouTube formats with the genre and subject up front.','Unexpected angles built around a mood, image or moment.','Familiar search phrases with an original hook.']
const tabs=[...document.querySelectorAll('#directions button')]
function fit(field){
  field.style.height='auto'
  field.style.height=field.scrollHeight+2+'px'
}
async function copy(text,field){
  try{
    await navigator.clipboard.writeText(text)
    toast('Copied')
  }catch{
    if(field){field.focus();field.select();toast('Selected · Copy manually')}
    else toast('Use the individual copy buttons')
  }
}
function render(i){
  direction=i
  remember()
  tabs.forEach((b,n)=>b.setAttribute('aria-pressed',String(i===n)))
  $('#hint').textContent=hints[i]
  $('#sources').hidden=i===1
  $('#cards').replaceChildren()
  last.groups[groups[i]].forEach((item,n)=>{
    const card=$('#choice').content.firstElementChild.cloneNode(true)
    card.querySelector('strong').textContent=tabs[i].textContent+' 0'+(n+1)
    const fields=[]
    card.querySelectorAll('.field').forEach((div,j)=>{
      const k=['title','description','hashtags'][j]
      const field=div.querySelector('textarea')
      field.id=k+n
      div.querySelector('label').htmlFor=field.id
      field.value=Array.isArray(item[k])?item[k].join(' '):item[k]
      field.oninput=()=>{item[k]=field.value;fit(field);remember()}
      div.querySelector('button').onclick=()=>copy(field.value,field)
      fields.push(field)
    })
    card.querySelector('.copyAll').onclick=()=>copy(fields.map(f=>f.value).join('\n\n'))
    $('#cards').append(card)
    fields.forEach(fit)
  })
}
tabs.forEach((btn,i)=>btn.onclick=()=>{
  render(i)
  if($('#directions').getBoundingClientRect().top<=10)$('#directions').scrollIntoView()
})
window.addEventListener('resize',()=>document.querySelectorAll('article textarea').forEach(fit))
function showResults(){
  openResults()
  $('#packages').hidden=$('#download').hidden=false
  $('#results-title').textContent=last.local?'Template drafts':'Your ideas'
  $('#notice').hidden=!last.local
  const sources=$('#sources')
  sources.replaceChildren()
  if(last.references.length){
    const details=document.createElement('details')
    const summary=document.createElement('summary')
    summary.textContent=(last.curated?'Saved YouTube examples':'Live YouTube references')+' ('+last.references.length+')'
    details.append(summary)
    for(const ref of last.references){
      const a=document.createElement('a')
      a.href='https://www.youtube.com/watch?v='+encodeURIComponent(ref.id)
      a.textContent=ref.title
      a.target='_blank'
      a.rel='noopener noreferrer'
      details.append(a)
    }
    sources.append(details)
  }else sources.textContent=last.local?'Cloud AI unavailable. These are local English templates with limited instruction support. Add a Gemini key under AI connection for custom writing.':'No live references available. Used common YouTube formats.'
  render(direction)
  $('#results-title').focus({preventScroll:true})
}
$('#download').onclick=()=>{
  const [kind]=JSON.parse(last.brief)
  const lines=['Aftercut · '+kind+' · '+(last.local?'Template drafts':'YouTube ideas')]
  for(const [i,group] of groups.entries()){
    const name=tabs[i].textContent
    lines.push('',name.toUpperCase(),'='.repeat(name.length))
    last.groups[group].forEach(({title,description,hashtags},n)=>{
      lines.push('',name+' '+(n+1),'Title: '+title,'Description:',description,'Hashtags: '+(Array.isArray(hashtags)?hashtags.join(' '):hashtags))
    })
  }
  const file=new Blob(['\uFEFF',lines.join('\n').replace(/\r?\n/g,'\r\n')],{type:'text/plain;charset=utf-8'})
  const link=document.createElement('a')
  link.href=URL.createObjectURL(file)
  link.download='Aftercut-'+kind+'-ideas.txt'
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
try{
  const saved=JSON.parse(sessionStorage.getItem(storageKey))
  if(saved){
    const [kind,t,n]=JSON.parse(saved.brief)
    modes[kind==='Music'?1:0].click()
    topic.value=t
    instructions.value=n
    last=saved.last
    direction=saved.direction
  }
}catch{}
route()
