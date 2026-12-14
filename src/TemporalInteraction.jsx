import React,{useLayoutEffect,useMemo,useRef,useState} from 'react';
import {temporalInteractions} from './temporalInteractions.js';

const names={pickup:'Going to pickup',loaded:'Transport',loading:'Loading',unloading:'Unloading',returning:'Returning',waiting:'Waiting to enter',idle:'Idle',charging:'Charging'};
const stamp=t=>new Date(t*1000).toISOString().slice(14,19);

export default function TemporalInteraction({run,time,selected,onSelect,onJump,conflict,onConflict}){
 const [width,setWidth]=useState(700);
 const [preview,setPreview]=useState(null);
 const element=useRef(null);
 useLayoutEffect(()=>{
  const measure=()=>setWidth(Math.max(160,element.current.clientWidth));
  measure();
  const observer=new ResizeObserver(measure);
  observer.observe(element.current);
  return ()=>observer.disconnect();
 },[]);
 const {ids,lanes,links}=useMemo(()=>temporalInteractions(run),[run]);
 const selectedWait=conflict&&links.find(l=>l.from===conflict.from&&l.to===conflict.to&&l.start===conflict.start);
 const detail=preview??selectedWait;
 const duration=run.frames.at(-1).t;
 const x=t=>40+(width-48)*Math.min(t,duration)/duration;
 const y=id=>29+ids.indexOf(id)*29;
 const height=ids.length?y(ids.at(-1))+12:36;
 const seek=(t,id)=>{onSelect(id);onJump(t)};
 return <section ref={element} className="temporal player-temporal wait-chart">
  <header><strong>Activity timeline</strong><div className="wait-legend"><span><i className="wait-duration"/>Traffic wait</span><span><i className="wait-peer"/>Waiting for</span></div>
   {detail&&<span className="wait-caption">{stamp(detail.start)} · {detail.from} waiting {detail.end-detail.start}s · Waiting for {detail.to}</span>}</header>
  <svg viewBox={`0 0 ${width} ${height}`} aria-label="Robot activity and waiting periods">
   {Array.from({length:6},(_,i)=>{
    const t=duration*i/5;
    return <g key={i}><text x={x(t)} y="11" textAnchor={i===0?'start':i===5?'end':'middle'}>{stamp(t)}</text><path d={`M${x(t)} 17 V${height}`} stroke="#34444f"/></g>;
   })}
   {ids.map(id=><g key={id}>
    <text x="3" y={y(id)+4} onClick={()=>onSelect(id)} className={id===selected||id===conflict?.to?'current-agent':''}>{id}</text>
    {lanes[id].map(b=><rect key={b.start} x={x(b.start)} y={y(id)-3} height="6" width={x(b.end)-x(b.start)} fill={['idle','charging','waiting'].includes(b.state)?'#394852':'#778b98'} onClick={()=>seek(b.start,id)}>
     <title>{id} · {names[b.state]} · {stamp(b.start)}–{stamp(Math.min(duration,b.end))}</title></rect>)}
   </g>)}
   {links.map(l=>{
    const at=x(l.start),source=y(l.from),barWidth=Math.max(2,x(l.end)-at);
    const label=`${l.from} waiting · Waiting for ${l.to} · ${stamp(l.start)}–${stamp(l.end)}`;
    const picked=conflict?.from===l.from&&conflict.to===l.to&&conflict.start===l.start;
    return <g opacity={detail&&detail!==l ? .38 : 1} aria-pressed={picked} key={[l.from,l.to,l.start].join('/')} className="wait-event" tabIndex="0" role="button" aria-label={label}
     onMouseEnter={()=>setPreview(l)} onMouseLeave={()=>setPreview(null)} onFocus={()=>setPreview(l)} onBlur={()=>setPreview(null)}
     onClick={()=>onConflict(l)} onKeyDown={e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();onConflict(l)}}}>
     <title>{label} · Based on recorded aisle occupancy</title>
     <line x1={at} x2={at} y1={source} y2={y(l.to)} stroke="transparent" strokeWidth="8"/>
     <line x1={at} x2={at} y1={source} y2={y(l.to)} stroke="currentColor" strokeDasharray="2 4" strokeWidth="1.25" strokeOpacity={detail===l?1:.6}/>
     <circle cx={at} cy={y(l.to)} r="3" fill="#17242f" stroke="currentColor" strokeWidth="1.5"/>
     <rect x={at-2} y={source-8} width={barWidth+4} height="16" fill="transparent"/>
     <rect x={at} y={source-3} width={barWidth} height="6" rx="1" fill="currentColor"/>
    </g>;
   })}
   <line x1={x(time)} x2={x(time)} y1="15" y2={height} stroke="white" opacity=".8" pointerEvents="none"/>
  </svg>
 </section>;
}
