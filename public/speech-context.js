// Pick connected phrases from the spoken content rather than ranking by word length.
// Retain nearby words so that e.g. "midnight train" stays a single subject.
const filler=new Set(('a an the and as at by but for from if in into of on or than that to through with while where which who when how this those these what then there here very also so just about your their all our its his her my me we they them you i it she he us was is were be been am are do did does has have had can could will would should gonna going really hello hey hi today welcome thank thanks please watch subscribe channel video why because every something again').split(' '))
const wordList=s=>s.toLowerCase().match(/[\p{L}\p{M}]+(?:['’\-][\p{L}\p{M}]+)*/gu)||[]
export function speechContext(text=''){
  const counts=new Map(), spans=[]
  const safe=text.replace(/(?:https?:\/\/|www\.)\S+|\S+@\S+|\S*\d{5,}\S*/giu,' ')
  for(const part of safe.split(/[.?!;:,。？！।\n]/u)){
    let phrase=[]
    function end(){
      if(phrase.length)spans.push(phrase)
      phrase=[]
    }
    for(const word of wordList(part)){
      if(filler.has(word)||word.length>34){end();continue}
      counts.set(word,(counts.get(word)||0)+1)
      phrase.push(word)
      if(phrase.length===4)end()
    }
    end()
  }
  const score=span=>Math.min(span.length,3)+span.reduce((s,w)=>s+Math.log(counts.get(w)),0)/span.length
  spans.sort((a,b)=>score(b)-score(a))
  const core=spans[0]||[]
  const related=spans.find(s=>s.some(w=>!core.includes(w)))||[]
  const tags=[...new Set([...core,...related,...counts.keys()])].filter(w=>w.length>1)
  tags.sort((a,b)=>counts.get(b)-counts.get(a)||b.length-a.length)
  return {subject:core.join(' '),detail:related.join(' '),tags:tags.slice(0,4)}
}
