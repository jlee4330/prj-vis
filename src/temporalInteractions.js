import {observedEdges} from './interaction.js';

export function temporalInteractions(run){
 const ids=run.frames[0].robots.map(r=>r.id);
 const lanes=Object.fromEntries(ids.map(id=>[id,[]]));
 const links=[];
 let active=new Map();
 for(const frame of run.frames){
  for(const r of frame.robots){
   const lane=lanes[r.id],state=r.waiting?'waiting':r.charging?'charging':r.state;
   if(lane.at(-1)?.state===state)lane.at(-1).end=frame.t+1;
   else lane.push({state,start:frame.t,end:frame.t+1});
  }
  const next=new Map();
  for(const e of observedEdges(frame,run.layout.stations)){
   if(e.label!=='Yielding')continue;
   let link=active.get(e.key);
   if(!link){
    link={kind:'wait',from:e.from,to:e.to,start:frame.t,end:frame.t};
    links.push(link);
   }
   link.end=Math.min(frame.t+1,run.frames.at(-1).t);
   next.set(e.key,link);
  }
  active=next;
 }
 return {ids,lanes,links:links.sort((a,b)=>a.start-b.start)};
}
