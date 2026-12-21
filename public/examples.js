// Public titles verified via YouTube oEmbed. No view counts or performance claims.
const films=[
  ['R6MlUcmOul8','Tears of Steel - Blender VFX Open Movie',/robot|vfx|future|sci.fi|space|earth|machine/i,'{name} — {format}'],
  ['eRsGyueVLvQ','Sintel - Open Movie by Blender Foundation',/dragon|fantasy|magic|forest|dream|castle/i,'{name}'],
  ['aqz-KE-bpKQ','Big Buck Bunny 60fps 4K - Official Blender Foundation Short Film',/animat|rabbit|animal|comedy|cartoon/i,'{name} | {format}']
]
const music=[
  ['mWRsgZuwf_8','Imagine Dragons - Demons (Official Music Video)',/rock|band|guitar/i,'{name} (Music Video)'],
  ['VU23OPQ1Pmc','Sai Abhyankkar - Katchi Sera (Music Video) | Think Indie',/indie|tamil|hindi|pop/i,'{name} | {format}'],
  ['60ItHLz5WEA','Alan Walker - Faded',/electronic|edm|dance|synth/i,'{name}'],
  ['V1Pl8CzNzCw','Billie Eilish, Khalid - lovely',/sad|piano|love|soft|acoustic/i,'{name}'],
  ['fEvM-OUbaKs','Coffee Jazz Music - Chill Out Lounge Jazz Music Radio',/jazz|chill|lo.fi|lounge/i,'{format} — {name}']
]
export function examples(mode,topic){
  const items=mode==='Music'?music:films
  const sorted=items.slice().sort((x,y)=>Number(y[2].test(topic))-Number(x[2].test(topic)))
  const formats=new Set()
  return sorted.filter(row=>!formats.has(row[3])&&formats.add(row[3])).slice(0,3)
    .map(([id,title,,pattern])=>({id,title,pattern}))
}
