import {LOOP} from './simulation.js';
export const ROBOT_COLORS=['#ff5449','#479bff','#ffd024','#22ce83','#cb70ff','#b6ff4c','#50a1ff','#ffe477'];
export const robotColor=id=>ROBOT_COLORS[Number(id.slice(1))-1]??'#a9bfcc';
export function position(r){return{x:r.worldX??(r.y-263)/28,z:r.worldZ??(r.x-465)/22}}
export function separation(a,b){const p=position(a),q=position(b);return Math.hypot(p.x-q.x,p.z-q.z)}
const distanceStops=[[0,[255,66,59]],[5,[255,185,0]],[10,[90,231,109]],[15,[32,217,242]],[20,[70,136,255]]];
export function distanceColor(meters){
 const end=distanceStops.findIndex(([limit])=>meters<=limit);
 if(end===0)return '#ff423b';
 if(end<0)return '#4688ff';
 const [startDistance,startColor]=distanceStops[end-1],[endDistance,endColor]=distanceStops[end];
 const fraction=(meters-startDistance)/(endDistance-startDistance);
 return '#'+startColor.map((v,i)=>Math.round(v+(endColor[i]-v)*fraction).toString(16).padStart(2,'0')).join('');
}
export function fleetDistances(robots){
 const pairs=[];
 for(let i=0;i<robots.length;i++){
  for(const other of robots.slice(i+1)){
   const robot=robots[i];
   const distance=separation(robot,other);
   pairs.push({a:robot,b:other,distance,color:distanceColor(distance)});
  }
 }
 return pairs;
}
export function analyze(run,start,end,selected,pair){
 const lo=Math.max(0,Math.floor(start)),hi=Math.min(run.frames.length-1,Math.floor(end));const duration=hi-lo+1;
 const cells=LOOP.map((p,node)=>({node,visits:0,revisits:0,occupied:0,firstWait:null,wait:0,agents:new Set(),directions:[],byAgent:{}}));
 const series=[],encounters=[];let currentEncounter=null;
 for(let t=lo;t<=hi;t++){
  const frame=run.frames[t];let waiting=0;
  for(const r of frame.robots){if(r.state==='idle')continue;const c=cells[r.node];c.occupied++;c.agents.add(r.id);c.wait+=r.waitDelta??(r.waiting?1:0);if(r.waiting)waiting++;if(c.firstWait===null&&(r.waitDelta>0||r.waiting))c.firstWait=t;const prev=t>0?run.frames[t-1].robots.find(a=>a.id===r.id):null;
   if(!prev||prev.node!==r.node){
    c.visits++;c.byAgent[r.id]=(c.byAgent[r.id]||0)+1;
    if(prev&&prev.node!==r.node){const dx=LOOP[r.node].x-LOOP[prev.node].x,dy=LOOP[r.node].y-LOOP[prev.node].y;c.directions.push({id:r.id,axis:Math.abs(dx)>Math.abs(dy)?'x':'y',t})}
   }
  }
  const a=frame.robots.find(r=>r.id===selected),b=frame.robots.find(r=>r.id===pair);const d=a&&b?separation(a,b):null;
  series.push({t,distance:d,waiting});
  if(d!==null&&d<3){if(currentEncounter)currentEncounter.end=t;else currentEncounter={t,end:t,min:d};currentEncounter.min=Math.min(currentEncounter.min,d)}else if(currentEncounter){encounters.push(currentEncounter);currentEncounter=null}
 }
 if(currentEncounter)encounters.push(currentEncounter);
 const crossings=[];
 cells.forEach(c=>{c.wait=Math.round(c.wait*10000)/10000;c.revisits=Math.max(0,(c.byAgent[selected]||0)-1);c.shared=c.agents.size;c.crossing=c.directions.some(a=>c.directions.some(b=>a.id!==b.id&&a.axis!==b.axis));c.occupancy=c.occupied/duration;c.agents=[...c.agents];if(c.crossing)crossings.push(c)});
 const values=series.map(p=>p.distance).filter(d=>d!==null);const minimum=values.length?Math.min(...values):null;
 const hotspots=cells.filter(c=>c.wait>0).sort((a,b)=>b.wait-a.wait).slice(0,3);
 const peakWait=series.reduce((best,p)=>p.waiting>best.waiting?p:best,series[0]);
 return{hotspots,peakWait,start:lo,end:hi,duration,cells,series,encounters,crossings,minimum,revisits:cells.reduce((s,c)=>s+c.revisits,0),maxWait:Math.max(1,...cells.map(c=>c.wait)),maxOccupancy:Math.max(.01,...cells.map(c=>c.occupancy)),maxRevisits:Math.max(1,...cells.map(c=>c.revisits))};
}
