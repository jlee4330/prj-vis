import React,{useMemo} from 'react';
import {interactionTimeline} from './interaction.js';
import {robotColor} from './spatial.js';

export default function InteractionGraph({run,second,selected,onSelect,conflict,onConflict}){
 const timeline=useMemo(()=>interactionTimeline(run),[run]);
 const edges=timeline[second],ids=run.frames[second].robots.map(r=>r.id);
 const matches=e=>e.label==='Yielding'&&e.from===conflict?.from&&e.to===conflict?.to;
 const inspect=e=>onConflict({from:e.from,to:e.to,start:e.since});
 const resourceId=id=>id.startsWith('Charging ')?'Charging':id;
 const highlighted=e=>conflict?matches(e):e.from===selected;
 const targets=new Set(edges.filter(highlighted).map(e=>resourceId(e.to)));
 // Draw the focused path last where several robots share a destination.
 const drawOrder=[...edges.filter(e=>!highlighted(e)),...edges.filter(highlighted)];
 const resources=['S1','S2','S3','Charging','Aisle'];
 const pos=new Map();
 const orderedRobots=new Set();
 resources.forEach((resource,index)=>{
  const members=edges.filter(e=>resourceId(e.to)===resource);
  if(resource!=='Aisle'||members.length)pos.set(resource,{x:52,y:26+index*48});
  for(const edge of members)orderedRobots.add(edge.from);
 });
 for(const id of ids)orderedRobots.add(id);
 const height=52+48*(Math.max(resources.length,ids.length)-1);
 const robotStart=(height-(ids.length-1)*42)/2;
 [...orderedRobots].forEach((id,index)=>pos.set(id,{x:220,y:robotStart+index*42}));
 const color=id=>ids.includes(id)?robotColor(id):'#a9bfcc';
 return <section className="interaction-view">
 <header><strong>Current interactions</strong></header>
 <svg viewBox={`0 0 294 ${height}`} role="group" aria-label="Robots grouped by station, with dashed arrows for yielding">
 <defs><marker id="dependency-tip" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0 L8 4 L0 8Z" fill="context-stroke"/></marker></defs>
 {drawOrder.map(e=>{
  const a=pos.get(e.from),b=pos.get(resourceId(e.to)),peer=ids.includes(e.to);
  const path=peer?`M250 ${a.y} C287 ${a.y},287 ${b.y},251 ${b.y}`:`M89 ${b.y} C140 ${b.y},143 ${a.y},191 ${a.y}`;
  return <path key={e.key} d={path} fill="none" onClick={e.label==='Yielding'?()=>inspect(e):undefined} style={{cursor:e.label==='Yielding'?'pointer':undefined}} opacity={(selected||conflict)&&!highlighted(e) ? .27 : 1} strokeWidth={highlighted(e)?2.8:1.5} stroke={matches(e)?'#ffba70':highlighted(e)?color(e.from):'#98afbf'} strokeDasharray={e.label==='Yielding'?'4 4':undefined} markerEnd={peer?'url(#dependency-tip)':undefined}><title>{e.from} → {e.to} · {e.label}</title></path>;
 })}
 {[...pos].map(([id,p])=><g key={id} role={ids.includes(id)?'button':undefined} tabIndex={ids.includes(id)?0:undefined} aria-pressed={ids.includes(id)?selected===id:undefined} aria-label={ids.includes(id)?id+' Follow':undefined} onClick={ids.includes(id)?()=>onSelect(id):undefined} onKeyDown={event=>{if(ids.includes(id)&&['Enter',' '].includes(event.key)){event.preventDefault();onSelect(id)}}} transform={`translate(${p.x} ${p.y})`}><rect x={ids.includes(id)?-29:-37} y="-15" width={ids.includes(id)?58:74} height="30" rx="7" fill={id===selected||targets.has(id)?'#294253':'#1d2d38'} strokeWidth={id===selected||targets.has(id)||id===conflict?.from||id===conflict?.to?2.5:1} stroke={id===conflict?.from||id===conflict?.to?'#ffba70':color(id)}/><text textAnchor="middle" dy="4">{id}</text></g>)}</svg>
 {!edges.length&&<p>No active assignments or waits.</p>}
 {edges.map(e=><div className={'edge-reading'+(matches(e)?' active-conflict':'')} key={e.key}>{e.label==='Yielding'?<button title="Based on recorded aisle occupancy" onClick={()=>inspect(e)}>{e.from} → {e.to}</button>:<b>{e.from} → {e.to}</b>}<span>{e.label}</span><time>{second-e.since}s</time></div>)}
 </section>;
}
