import {execFileSync} from "node:child_process"
const variants=["base","current","gl"]
for(let i=0;i<3;i++)for(let k=0;k<3;k++){
 execFileSync(process.execPath,["benchmarks/profile.mjs",variants[(i+k)%3],String(i)],{stdio:"inherit"})
}
