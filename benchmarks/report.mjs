import fs from "node:fs"
const file=name=>'output/051/'+name+'.json'
const get=name=>JSON.parse(fs.readFileSync(file(name)))
const mean=a=>a.reduce((x,y)=>x+y,0)/a.length
const percentile=(a,q)=>a[Math.max(0,Math.ceil(a.length*q)-1)]
function summary(frames){
 const t=frames.map(f=>f[1]).sort((a,b)=>a-b)
 const columns=[1000/mean(t),1000/mean(t.slice(-Math.ceil(t.length*.01))),mean(t),percentile(t,.95),percentile(t,.99),mean(frames.map(f=>f[2])),mean(frames.map(f=>f[3]))]
 return columns.map(x=>Number(x.toFixed(3)))
}
const result={}
for(const prefix of ['','paired-'])for(const v of ['base','current','gl'])for(const mode of prefix?['720']:['720','1080','auto']){
 const key=prefix+v+mode
 if(!fs.existsSync(file(key+'-2')))continue
 const groups=[0,1,2].map(i=>get(key+'-'+i))
 const frames=groups.flatMap(g=>g.frames)
 const cases=[...new Set(frames.map(f=>f[0]))]
 result[key]={total:summary(frames),widths:groups.map(g=>g.frames.at(-1)[4]),cases:Object.fromEntries(cases.map(tag=>[tag,summary(frames.filter(f=>f[0]===tag))]))}
 console.log(key,result[key].total.join(' '),result[key].widths.join('/'))
}
if(fs.existsSync(file('soak720-0'))){
 const s=get('soak720-0')
 console.log('soak',s.frames.length,s.memory.length,summary(s.frames),s.memory[0],s.memory.at(-1),Math.max(...s.memory.map(m=>m[1])))
}
const cpu=get('cpu')
for(const n of new Set(cpu.map(c=>c.n)))console.log('cpu',n,[0,1].map(k=>mean(cpu.filter(c=>c.n===n).map(c=>c.metrics[k].mean)).toFixed(4)))
const loads=get('load')
for(const name of new Set(loads.map(l=>l.name)))console.log('load',name,[1280,1920].map(w=>mean(loads.filter(l=>l.name===name&&l.width===w).map(l=>l.ready)).toFixed(1)))
fs.writeFileSync(file("metrics"),JSON.stringify(result,null,2))
