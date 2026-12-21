import {examples} from './examples.js'
import {speechContext} from './speech-context.js'
const words = s=>s.match(/[\p{L}\p{M}\d]+/gu)||[]
const ignored = new Set('this that the and are where when who what their only they just without into for his her every with about from short film video music song track official first after last then through has its one two how'.split(' '))
for(const word of 'called named titled featuring official single dreamy tiny little big lonely sleepy deserted abandoned silent about light low lit warm muted tones indie cinematic beat consistent possible subjects short cool returns walks waters missing'.split(' '))ignored.add(word)
const keywords=s=>[...new Set(words(s).filter(x=>x.length>2&&!ignored.has(x.toLowerCase())))].slice(0,4)
const caps=s=>s.replace(/(^|\s)\p{L}/gu,x=>x.toUpperCase())
const shorten=(s,n)=>s.length<=n?s:s.slice(0,n-1).replace(/\s+\S*$/,'').trim()+'…'

export function directions(mode,topic,transcript=''){
  const music=mode==='Music'
  const {subject,detail}=speechContext(transcript)
  topic+=' '+transcript
  const mood=/sad|lonely|loss|melanchol|abandon|goodbye/i.test(topic)?'quiet and bittersweet':
    /energetic|dance|beat|party/i.test(topic)?'rhythmic and upbeat':
    /dark|ghost|mystery|thriller/i.test(topic)?'tense and atmospheric':'clear and evocative'
  const angle=subject?'Build the hook around “'+subject+'”'+(detail?' and connect it to “'+detail+'”':'')+'. ':''
  return angle+'Keep the tone '+mood+'. '+(music?'Lead with the feeling of the track. Keep the song title prominent and avoid made-up lyrics.':'Open with the central image. Build curiosity without revealing the ending.')+' Use a short description and three hashtags.'
}

export function draft(mode,topic,notes,transcript='',visual=''){
  const music=mode==='Music'
  const title=topic.match(/["“]([^"”]{2,50})["”]/)?.[1]
  const subject=topic.trim().replace(/\s+/g,' ').replace(/[.!?]+$/,'')
  const genre=subject.match(music?/\b(indie|lo-fi|jazz|classical|ambient|synth|pop|rock|folk|electronic|hip hop|rap)\b/i:/\b(animation|animated|documentary|horror|sci[ -]?fi|thriller|fantasy|romantic|drama|comedy)\b/i)?.[0]
  const speech=speechContext(transcript)
  const cues=speech.tags
  const tags=[...cues,...keywords(title?title+' '+subject:subject)].filter(t=>t.toLowerCase()!==genre?.toLowerCase())
  const a=caps(tags[0]|| (music?'Sound':'Silence')),b=caps(tags[1]||(music?'Echo':'Light'))
  const spoken=shorten(caps(speech.subject),42)
  const detail=shorten(caps(speech.detail),32)
  const name=spoken?(title?shorten(title,26)+' — ':'')+spoken:title||shorten(subject.split(/[.!?]/)[0],50)
  const kind=music?'Music Video':'Short Film'
  const format=(genre?caps(genre)+' ':'')+kind
  const hook=cues.length?caps(cues[0]):music?'One More Listen':'A Closer Look'
  const short=/brief|short description|one line|one sentence/i.test(notes)
  const tone=/myster|suspense|dark/i.test(notes)?'What stays hidden?':music?'Listen for the spaces between the notes.':'Watch for the details at the edge of the frame.'
  const pitch=subject+'.'
  const focus=title||name
  const families={
    familiar:[[name+' | '+format, pitch, format+'.'],[format+' — '+name,'Watch '+(music?'the music video':'the short film')+'.',pitch],[name+' ('+kind+')',pitch,music?'Turn up the volume and press play.':'What stood out to you?']],
    creative:[[music?focus+' After Midnight':a+' / '+b,tone,pitch],[music?'Somewhere Beyond '+focus:'Somewhere Between '+a+' and '+b,pitch,music?'A moment to return to on repeat.':'Look again. Which image stays with you?'],['What Remains of '+(music?focus:a)+'?',music?'Close your eyes for the first listen.':'Start with one image.',pitch]],
    hybrid:[[name+' | '+kind+' • '+hook,pitch,tone],[format+' | Beyond '+(music?focus:a), tone,pitch],[(music?focus+' on Repeat':a+' & '+b)+' — '+format,pitch,music?'Where would you play this song?':'How would you tell this story?']]
  }
  if(spoken){
    const other=detail||'The Story Within'
    const pairing=spoken+' / '+other
    const framing=visual.replace(/[.!?]+$/,'')
    const scene=framing&&!subject.includes(framing)?subject+'. '+framing:subject
    const backdrop=shorten(scene,340)+'.'
    const medium=music?'song':'film'
    const contrast=detail?'What connects '+speech.subject+' and '+speech.detail+'?':'What makes '+speech.subject+' worth another look?'
    const lead=spoken+' takes center stage'+(detail?', with '+speech.detail+' close behind':'')+'.'
    const focusLine='A '+medium+' about '+speech.subject+(detail?' and '+speech.detail:'')+'.'
    families.familiar=[
      [name,focusLine,backdrop],
      [name,lead,backdrop],
      [name,'Explore '+speech.subject+' in this '+format.toLowerCase()+'.',backdrop]
    ]
    families.creative=[
      [pairing,contrast,backdrop],
      ['Beyond '+spoken,spoken+'. '+tone,backdrop],
      [other+': '+spoken,'What does '+speech.subject+' look like through a different lens?',backdrop]
    ]
    families.hybrid=[
      [name+' | '+format+' • '+other,'Step into the world of '+speech.subject+'.',backdrop],
      [format+' | Beyond '+spoken,'At the heart of this '+medium+' is '+speech.subject+'.',backdrop],
      [spoken+' — '+other+' | '+kind,spoken+' sets the tone. '+(music?'Listen closely.':'Watch closely.'),backdrop]
    ]
  }
  const references=examples(mode,topic+' '+speech.subject+' '+speech.detail)
  references.forEach(({pattern},i)=>{
    families.familiar[i][0]=pattern.replace('{name}',()=>name).replace('{format}',format)
  })
  const groups={}
  for(const [k,entries] of Object.entries(families)){
    groups[k]=entries.map(([t,x,y],i)=>({
      title:shorten(t,95),
      description:short?shorten(x+' '+y,180):x+'\n\n'+y,
      hashtags:[...new Set(['#'+kind.replace(' ',''),'#'+(i===1?b:a),'#'+(genre?caps(genre).replace(/\W/g,''):music?'NowPlaying':'Cinema'),...(notes.match(/#[\p{L}\p{M}\d_]+/gu)||[])])]
    }))
  }
  return {groups,references,local:true,curated:true}
}

export async function inspect(mode,frames,transcript=''){
  const images=await Promise.all(frames.map(async src=>{const img=new Image();img.src=src;await img.decode();return img}))
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=20
  const ctx=canvas.getContext('2d',{willReadFrequently:true})
  let red=0,green=0,blue=0,change=0,prev
  for(const img of images){
    ctx.drawImage(img,0,0,20,20)
    const pixels=ctx.getImageData(0,0,20,20).data
    for(let i=0;i<pixels.length;i+=4){
      red+=pixels[i];green+=pixels[i+1];blue+=pixels[i+2]
      if(prev)change+=Math.abs(pixels[i]-prev[i])
    }
    prev=pixels
  }
  const count=400*images.length
  const light=(red+green+blue)/(count*3)
  const tone=blue>red*1.14?'cool blue':red>blue*1.14?'warm':green>red*1.12?'green':'muted'
  const pace=change/count>40?'contrasting scenes':'a consistent visual rhythm'
  let labels=[]
  try{
    const {classify}=await import('/vision.js')
    labels=await classify(images)
  }catch{ /* Color and rhythm still work without the optional model. */ }
  const topic='A '+(light<80?'low-light':light>166?'bright':'softly lit')+' '+(mode==='Music'?'music video':'film')+' with '+tone+' tones and '+pace+'.'+(labels.length?' Possible subjects: '+labels.join(', ')+'.':'')
  return {topic,visual:topic,instructions:'Use a '+(light<80?'moody':'vivid')+' opening inspired by the '+tone+' palette. '+directions(mode,topic,transcript),local:true}
}
