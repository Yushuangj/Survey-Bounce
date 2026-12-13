import { Run } from "@game/core/Run"
import { Enemy } from "@game/core/Encounter"
import { paint } from "@game/field"
import { nodes } from "@game/world"
export function scene(canvas,stage,batch) {
 const r=new Run()
 r.stage=stage
 r.retry()
 const c=canvas.getContext("2d")
 const center=nodes[r.area.end]
 const camera={x:center.x-640.25,y:center.y-360.75}
 r.p={x:center.x-220,y:center.y}
 r.aim={x:center.x+230,y:center.y}
 r.enemies=[new Enemy(51,stage===4?"boss":"melee",center.x+220,center.y-80,10)]
 r.preview=[{x:center.x+70,y:center.y+155,letter:"M"}]
 r.skill.addActualDamage(25);r.ultRequest=true
 r.queue(r.aim)
 r.advance(270)
 r.effect({x:center.x+90,y:center.y},"spin",0)
 r.effects.at(-1).age=130
 r.effect(r.enemies[0],"hit",1,undefined,3)
 for(let i=0;i<4;i++)paint(c,r,true,true,undefined,0,camera,batch)
 return batch?.uploads??0
}
