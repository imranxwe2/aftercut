import * as tf from '@tensorflow/tfjs'
import { IMAGENET_CLASSES } from '@tensorflow-models/mobilenet/dist/imagenet_classes.js'
let net
export async function classify(images){
  if(!net){
    await tf.setBackend('cpu')
    net=await tf.loadLayersModel('/model.json')
  }
  const signals=new Map()
  for(const img of images){
    const scores=tf.tidy(()=>{
      const pixels=tf.browser.fromPixels(img)
      const input=tf.image.resizeBilinear(pixels,[224,224]).toFloat().div(127.5).sub(1).expandDims(0)
      return net.predict(input).flatten()
    })
    const probs=await scores.data()
    scores.dispose()
    const best=probs.indexOf(Math.max(...probs))
    const label=IMAGENET_CLASSES[best]?.split(',')[0]
    if(label && probs[best]>.45)signals.set(label,(signals.get(label)||0)+1)
    await tf.nextFrame()
  }
  return [...signals].filter(([,n])=>n>=2).sort((a,b)=>b[1]-a[1]).slice(0,2).map(([s])=>s)
}
