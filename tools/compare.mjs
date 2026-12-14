import {build} from "vite"
import {chromium} from "@playwright/test"
import {resolve} from "node:path"
import {writeFileSync} from "node:fs"
const dir="output/051/"
const browser=await chromium.launch({channel:"chromium"})
try{
 const p=await browser.newPage({viewport:{width:1280,height:720}})
 for(const [name,path] of [["Frozen",dir+"base/src05/src/game"],["Current","src/game"],["Tiles","src/game"]]){
 const payload=await build({configFile:false,resolve:{alias:{"@game":resolve(path)}},build:{write:false,lib:{name,entry:name==="Tiles"?"src/game/TileBatch.ts":"benchmarks/visual.ts",formats:["iife"]}}})
 await p.addScriptTag({content:payload[0].output[0].code})
 }
 const rows=[]
 for(let stage=0;stage<5;stage++){
 const data=await p.evaluate(stage=>{
 const canvas=()=>Object.assign(document.createElement("canvas"),{width:1280,height:720})
 const a=canvas(),b=canvas(),c=canvas(),d=canvas()
 document.body.style.margin="0";document.body.replaceChildren(c)
 const gl=Tiles.createLayer(c)
 Frozen.scene(a,stage);Current.scene(b,stage)
 const uploads=Current.scene(c,stage,gl)
 const mix=d.getContext("2d")
 if(gl)mix.drawImage(gl.gl.canvas,0,0)
 mix.drawImage(c,0,0)
 function compare(a,b){
 const pixels=cv=>cv.getContext("2d").getImageData(0,0,1280,720).data
 const x=pixels(a),y=pixels(b)
 let bad=0,total=0,max=0
 for(let k=0;k<x.length;k+=4){
 const delta=Math.max(...[0,1,2,3].map(i=>Math.abs(x[k+i]-y[k+i])))
 total+=delta;max=Math.max(max,delta);if(delta>12)bad++
 }
 return {bad,mean:total/921600,max}
 }
 return {stage,canvas:compare(a,b),gl:compare(a,d),uploads}
 },stage)
 rows.push(data)
 await p.screenshot({path:dir+"gl-scene-"+stage+".jpg"})
 }
 console.log(rows)
 writeFileSync(dir+"visual.json",JSON.stringify(rows,null,2))
 if(rows.some(r=>r.canvas.bad>0))throw Error("Canvas regression")
}finally{await browser.close()}
