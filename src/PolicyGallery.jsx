import React,{createContext,useContext,useEffect,useState} from 'react';

import FactoryScene from './scene/FactoryScene.jsx';

export const stamp=t=>new Date(t*1000).toISOString().slice(14,19);
const GalleryTime=createContext(0);
export function GalleryPlayback({active,duration,children}){
 const [time,setTime]=useState(0);
 useEffect(()=>{
  if(!active)return;
  const start=performance.now();
  setTime(0);
  const timer=setInterval(()=>setTime(((performance.now()-start)*4/1000)%duration),50);
  return ()=>clearInterval(timer);
 },[active,duration]);
 return <GalleryTime.Provider value={time}>{children}</GalleryTime.Provider>;
}
export function FactoryThumb({entry}){
 const time=useContext(GalleryTime);
 return <div className="factory-thumb" role="img" aria-label={entry.title+' top-view factory replay'}>
  <FactoryScene preview run={entry.run} time={time%entry.run.config.duration} view="top"
   layers={{labels:false}} intents={[]} distances={[]} selected={null} focusNode={null}/>
 </div>;
}
const axes=[
 ['Transfers','jobs'],['Empty travel','m'],['Workload SD','s'],['Traffic wait','s'],['Traffic stops','stops']
];
function profileValues(entry){
 return [...entry.metrics.slice(0,3),entry.run.metrics.peerWaitSeconds,entry.run.metrics.peerWaitStops];
}
const formatValue=new Intl.NumberFormat('en',{maximumFractionDigits:1});
export function PolicyProfiles({entries,selected,onSelect,onMonitor}){
 const bounds=axes.map((_,i)=>{
  const values=entries.map(e=>profileValues(e)[i]);
  return [Math.min(...values),Math.max(...values)];
 });
 const x=i=>65+i*190;
 const y=(v,i)=>{
  const [min,max]=bounds[i];
  return max===min?100:150-100*(v-min)/(max-min);
 };
 const order=[...entries.filter(e=>!selected.includes(e)),...selected];
 const colors=['#9de5c8','#ffc183'];
 return <section className="policy-profiles">
  <header><h2>Policy performance</h2><div className="profile-legend">{selected.map((entry,i)=><button key={entry.id} onClick={()=>onMonitor(entry.id)} style={{color:colors[i]}} aria-label={entry.title+' Open in monitoring'}>{i?'B':'A'} · {entry.title} ↗</button>)}</div></header>
  <div className="profile-plot"><svg viewBox="0 0 890 184" aria-label="Parallel coordinates comparing recorded policy outcomes">
   {axes.map(([label,unit],i)=><g key={label}>
    <text x={x(i)} y="15">{label} · {unit}</text>
    <path d={`M${x(i)} 50v100`} stroke="#536977"/>
    {bounds[i][0]===bounds[i][1]?<text x={x(i)} y="123">{formatValue.format(bounds[i][0])}</text>:<>
     <text x={x(i)} y="38">{formatValue.format(bounds[i][1])}</text>
     <text x={x(i)} y="170">{formatValue.format(bounds[i][0])}</text></>}
   </g>)}
   {order.map(entry=>{
    const slot=selected.indexOf(entry),picked=slot>=0,points=profileValues(entry).map((v,i)=>[x(i),y(v,i)].join(',')).join(' ');
    return <g key={entry.id} role="button" tabIndex="0" aria-label={entry.title+' Select'} aria-pressed={picked} onClick={()=>onSelect(entry.id)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onSelect(entry.id)}}}>
     <title>{entry.title} · {profileValues(entry).map((v,i)=>axes[i][0]+' '+formatValue.format(v)+axes[i][1]).join(' · ')}</title>
     <polyline points={points} fill="none" stroke="transparent" strokeWidth="13"/>
     <polyline points={points} fill="none" stroke={colors[slot]??'#92a5c6'} strokeDasharray={slot===1?'7 4':undefined} opacity={picked?1:(selected.length ? .28 : .6)} strokeWidth={picked?3:1.5}/>
     {picked&&profileValues(entry).map((v,i)=><circle key={i} cx={x(i)} cy={y(v,i)} r={slot===1?3:4.5} fill={colors[slot]}/>)}
    </g>;
   })}
  </svg></div>
  {selected.length===2&&<div className="profile-values"><table>
   <caption>Selected runs · {selected[0].run.config.seed===selected[1].run.config.seed?'Same order seed':'Different order seeds'}</caption>
   <thead><tr><th>Metric</th><th>A · {selected[0].title}</th><th>B · {selected[1].title}</th><th>Difference (B − A)</th></tr></thead>
   <tbody>{axes.map(([label,unit],i)=>{
    const [a,b]=selected.map(entry=>profileValues(entry)[i]),diff=Number((b-a).toFixed(1));
    return <tr key={label}><th>{label} · {unit}</th><td>{formatValue.format(a)}</td><td>{formatValue.format(b)}</td><td>{diff>0?'+':''}{formatValue.format(diff)}</td></tr>;
   })}</tbody>
  </table></div>}
 </section>;
}
