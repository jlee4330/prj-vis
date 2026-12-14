import React,{useMemo} from 'react';
import {interactionTimeline} from './interaction.js';
import {robotColor} from './spatial.js';

export default function InteractionGraph({run,second,selected,onSelect,conflict,onConflict}){
 const timeline=useMemo(()=>interactionTimeline(run),[run]);
 const edges=timeline[second],ids=run.frames[second].robots.map(r=>r.id);
 const matches=e=>e.label==='Yielding'&&e.from===conflict?.from&&e.to===conflict?.to;
 const inspect=e=>onConflict({from:e.from,to:e.to,start:e.since});
 const resourceId=id=>id.startsWith('Charging ')?'Chargers':id;
 const resources=['S1','S2','S3','Chargers','Junction','Aisle'];
 const pos=new Map();
 ids.forEach((id,i)=>pos.set(id,{x:70,y:42+i*54}));
 resources.forEach((id,i)=>{
  if(i<3||edges.some(e=>resourceId(e.to)===id))pos.set(id,{x:246,y:42+i*54});
 });
 const height=72+(Math.max(ids.length,resources.length)-1)*54;
 const color=id=>ids.includes(id)?robotColor(id):'#a9bfcc';
 return <section className="interaction-view">
 <header><strong>Current interactions</strong><time>{new Date(second*1000).toISOString().slice(14,19)}</time></header>
 <svg viewBox={`0 0 294 ${height}`} role="group" aria-label="Current interactions between robots and resources">
 <defs><marker id="dependency-tip" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0 L8 4 L0 8Z" fill="#98afbf"/></marker></defs>
 {edges.map(e=>{
  const a=pos.get(e.from),b=pos.get(resourceId(e.to)),peer=ids.includes(e.to);
  const path=peer?`M40 ${a.y} C5 ${a.y},5 ${b.y},39 ${b.y}`:`M100 ${a.y} C153 ${a.y},167 ${b.y},207 ${b.y}`;
  return <path key={e.key} d={path} fill="none" onClick={e.label==='Yielding'?()=>inspect(e):undefined} style={{cursor:e.label==='Yielding'?'pointer':undefined}} opacity={conflict&&!matches(e) ? .35 : 1} strokeWidth={matches(e)?3:1.5} stroke={matches(e)?'#ffba70':'#98afbf'} strokeDasharray={e.label==='Yielding'?'4 4':undefined} markerEnd="url(#dependency-tip)"><title>{e.from} → {e.to} · {e.label}</title></path>;
 })}
 {[...pos].map(([id,p])=><g key={id} role={ids.includes(id)?'button':undefined} tabIndex={ids.includes(id)?0:undefined} aria-pressed={ids.includes(id)?selected===id:undefined} aria-label={ids.includes(id)?id+' Follow':undefined} onClick={ids.includes(id)?()=>onSelect(id):undefined} onKeyDown={event=>{if(ids.includes(id)&&['Enter',' '].includes(event.key)){event.preventDefault();onSelect(id)}}} transform={`translate(${p.x} ${p.y})`}><rect x={ids.includes(id)?-29:-37} y="-15" width={ids.includes(id)?58:74} height="30" rx="7" fill={id===selected?'#294253':'#1d2d38'} strokeWidth={id===conflict?.from||id===conflict?.to?3:1} stroke={id===conflict?.from||id===conflict?.to?'#ffba70':color(id)}/><text textAnchor="middle" dy="4">{id}</text></g>)}</svg>
 {!edges.length&&<p>No active assignments or waits.</p>}
 {edges.map(e=><div className={'edge-reading'+(matches(e)?' active-conflict':'')} key={e.key}>{e.label==='Yielding'?<button title="Based on recorded aisle occupancy" onClick={()=>inspect(e)}>{e.from} → {e.to}</button>:<b>{e.from} → {e.to}</b>}<span>{e.label}</span><time>{second-e.since}s</time></div>)}
 </section>;
}
