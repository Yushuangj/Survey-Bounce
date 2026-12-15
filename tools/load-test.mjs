import { chromium } from "@playwright/test"
import { pathToFileURL } from "node:url"
import { writeFileSync } from "node:fs"
import assert from "node:assert/strict"
const root="output/052/"
const b=await chromium.launch({channel:"chromium"})
const results=[]
try{
 for(const width of [1280,1920])for(let i=0;i<3;i++)for(const name of i===1?["Survey-Bounce","base/Survey-Bounce"]:["base/Survey-Bounce","Survey-Bounce"]){
 const p=await b.newPage({viewport:{width,height:width*9/16},offline:true})
 const errors=[]
 p.on("pageerror",e=>errors.push(e.message))
 await p.addInitScript(()=>{
 window.decodeTimes=[]
 const Native=window.Image
 window.Image=class extends Native{
 constructor(...args){super(...args);this.addEventListener("load",async()=>{const now=performance.now();await this.decode();window.decodeTimes.push([now,performance.now()])})}
 }
 })
 const start=performance.now()
 await p.goto(pathToFileURL(root+name+".html").href)
 await p.waitForSelector('[data-action="start"]')
 const ready=performance.now()-start
 await p.waitForFunction(()=>window.decodeTimes.length>0)
 const data=await p.evaluate(()=>({title:performance.now(),images:window.decodeTimes,internal:document.querySelector("canvas").width}))
 results.push({name,width,ready,...data})
 if(i===0&&name==="Survey-Bounce"){
 await p.screenshot({path:root+"menu-"+width+".jpg",quality:90})
 await p.click('[data-action="settings"]')
 await p.waitForSelector('[data-action="resume"]')
 await p.click('[data-action="resume"]')
 await p.click('[data-action="arena"]')
 await p.waitForSelector("#back")
 assert.match(await p.locator("#lobby").innerText(),/房主启动器/)
 await p.click("#back")
 await p.waitForSelector('[data-action="start"]')
 }
 assert.deepEqual(errors,[])
 await p.close()
 }
 writeFileSync(root+"load.json",JSON.stringify(results,null,2))
 console.log('12 loads, both settings and file mode navigation passed')
}finally{await b.close()}
