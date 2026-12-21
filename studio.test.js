import test from 'node:test'
import assert from 'node:assert/strict'
import handler,{videoId} from './api/studio.js'
import {draft,directions} from './public/local.js'
import {examples} from './public/examples.js'

async function call(body,headers={}){
  let result
  const res={setHeader(){},end(text){result=JSON.parse(text)}}
  await handler({body,method:'POST',headers:{'content-type':'application/json',...headers}},res)
  return [res.statusCode,result]
}
test('validates video identifiers without following untrusted links',()=>{
  assert.equal(videoId('https://www.youtube.com/watch?v=R6MlUcmOul8'),'R6MlUcmOul8')
  assert.equal(videoId('https://youtu.be/R6MlUcmOul8'),'R6MlUcmOul8')
  assert.equal(videoId('https://example.org/watch?v=R6MlUcmOul8'),undefined)
})
for(const [mode,topic] of [['Film','A tiny robot waters a garden on Earth'],['Music','An electronic song called “Blue River”']]){
  test(mode+' provides three distinct, editable groups and real source IDs',()=>{
    const result=draft(mode,topic,directions(mode,topic))
    assert.equal(Object.keys(result.groups).length,3)
    for(const arr of Object.values(result.groups)){
      assert.equal(arr.length,3)
      assert.equal(new Set(arr.map(x=>x.title)).size,3)
      assert.equal(new Set(arr.map(x=>x.description)).size,3)
      assert.ok(arr.every(x=>x.hashtags.length>=2))
    }
    assert.equal(examples(mode,topic)[0].id,mode==='Film'?'R6MlUcmOul8':'60ItHLz5WEA')
  })
}
test('reject invalid submissions before invoking AI',async()=>{
  for (const body of [{mode:'Film',action:'generate',topic:'   '},{mode:'Music',action:'analyze',frames:['https://example.com/a']},{mode:'Film',action:'generate',topic:'a'.repeat(1801)}]){
    assert.equal((await call(body))[0],400)
  }
})
test('speech informs local suggestions and drafts without inserting a verbatim transcript',()=>{
  const transcript='Today we are growing bright red tomatoes in the summer sunshine.'
  const prompt=directions('Film','A blue sky',transcript)
  assert.match(prompt,/tomatoes/i)
  const result=draft('Film','A blue sky','',transcript)
  for(const group of Object.values(result.groups))assert.match(JSON.stringify(group),/tomatoes/i)
  assert.ok(!JSON.stringify(result).includes(transcript))
  assert.ok(!directions('Film','A blue sky').includes('tomatoes'))
})
test('Gemini provider contract for structured generation and video input (mock transport)',async t=>{
  const original=globalThis.fetch
  t.after(()=>{globalThis.fetch=original})
  const headers={'x-gemini-key':'fake-gemini-test-key-00000'}
  let observed=false
  const transcript='We are picking tomatoes in the garden.'
  let contexts=0
  const visual='A lighthouse on a cliff'
  globalThis.fetch=async(url,options)=>{
    assert.match(String(url),/generativelanguage.googleapis.com/)
    const body=JSON.parse(options.body)
    if(options.body.includes(transcript))contexts++
    const fields=body.generationConfig.responseJsonSchema||body.generationConfig.responseSchema
    if(fields.properties.familiar)assert.ok(options.body.includes(visual))
    const data=fields.properties.familiar?draft('Film','A tiny robot waters a garden','').groups:{topic:'A garden',instructions:'Focus on nature.',visual}
    if(options.body.includes('image/jpeg'))observed=true
    return Response.json({candidates:[{content:{role:'model',parts:[{text:JSON.stringify(data)}]},finishReason:'STOP'}],usageMetadata:{promptTokenCount:10,candidatesTokenCount:30,totalTokenCount:40}})
  }
  const [code,data]=await call({action:'generate',mode:'Film',topic:'Robot garden',transcript,visual},headers)
  assert.equal(code,200)
  assert.equal(data.groups.creative.length,3)
  assert.equal((await call({action:'analyze',mode:'Film',frames:['data:image/jpeg;base64,/9j/AAAA'],transcript},headers))[0],200)
  assert.equal((await call({action:'suggest',mode:'Film',topic:'Robot garden',transcript,visual},headers))[0],200)
  assert.equal(contexts,3)
  assert.ok(observed)
})
test('same visuals, different narration changes every draft in film and music modes',()=>{
  for(const mode of ['Film','Music']){
    const generate=s=>draft(mode,'A blue sky','short description',s,'Cool colors at dusk.').groups
    const garden=generate('Today we are growing bright red tomatoes in the summer sunshine.')
    const train=generate('Today we are riding a midnight train through the snowy mountains.')
    for(const key of Object.keys(garden)){
      garden[key].forEach((item,i)=>{
        const other=train[key][i]
        for(const field of ['title','description','hashtags'])assert.notDeepEqual(item[field],other[field])
        assert.match(item.title,/tomatoes/i)
        assert.match(other.title,/train/i)
        assert.match(item.description,/tomatoes/i)
        assert.match(other.description,/train/i)
        assert.match(other.description,/cool colors/i)
      })
    }
  }
})
