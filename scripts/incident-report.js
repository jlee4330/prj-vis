import {writeFileSync} from 'node:fs';
import {simulate,JUNCTION} from '../src/simulation.js';

const cases=[];
for(const seed of [42,43,44,45,46]){
 for(const policy of ['fifo','nearest']){
  const control=simulate({seed,dispatch:policy,incident:false});
  for(const type of ['machine','junction']){
   for(const seconds of [80,160]){
    const start=360,end=start+seconds;
    const run=simulate({seed,dispatch:policy,incidentType:type,incidentStart:start,incidentEnd:end});
    const firstService=type==='machine'
     ?run.frames.find(f=>f.t>=end&&f.stations[1].activeJob&&f.stations[1].remaining<(run.frames[f.t-1]?.stations[1].remaining??0))
     :run.frames.find(f=>f.t>=end&&f.robots.some((r,i)=>r.node===JUNCTION&&run.frames[f.t-1].robots[i].node!==JUNCTION));
    const series=run.frames.filter(f=>f.t>=start-60&&f.t%5===0).map(f=>({t:f.t,actual:f.completed,baseline:control.frames[f.t].completed}));
    const transfers=run.events.filter(e=>e.type==='unloaded'&&e.station===2&&e.t>=start&&e.t<end);
    const id=[seed,type,seconds,policy].join('-');
    cases.push({id,seed,type,seconds,policy,start,end,series,continuity:transfers.length,robots:[...new Set(transfers.map(e=>e.robotId))],restart:firstService?firstService.t-end:null,delta:run.metrics.completed-control.metrics.completed,actual:run.metrics.completed,baseline:control.metrics.completed,waitDelta:Math.round(run.metrics.wait-control.metrics.wait)});
   }
  }
 }
}
writeFileSync('public/data/incidents.json',JSON.stringify(cases));
console.log('Recorded',cases.length,'paired incident cases');
