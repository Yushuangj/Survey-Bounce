const {spawn}=require('node:child_process')
const {once}=require('node:events')
const {setTimeout:sleep}=require('node:timers/promises')
const assert=require('node:assert/strict')
const root='output/05/host/'
function launch(flag){
 const p=spawn(root+'node.exe',[root+'start.cjs',flag],{windowsHide:true})
 p.stdout.pipe(process.stdout);p.stderr.pipe(process.stderr)
 return p
}
;(async()=>{
 const local=launch('--lan')
 const ended=once(local,'exit')
 try{
 await sleep(1800)
 const game=await fetch('http://127.0.0.1:8787/')
 assert.equal(game.status,200)
 assert.ok((await game.text()).includes('Survey Bounce'))
 console.log('local game opened using portable runtime')
 }finally{
 if(local.exitCode===null)launch('--stop')
 }
 assert.equal((await ended)[0],0)
 console.log('local stop confirmed')
 const pub=launch('--public')
 const close=once(pub,'exit')
 pub.stdin.write('NO\n')
 assert.equal((await close)[0],0)
 console.log('public prompt cancelled, no tunnel started')
})()
