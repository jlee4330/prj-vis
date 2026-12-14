import {batteryBands,batteryColor} from './batteryLevel.js';
import React,{useMemo} from 'react';

export default function BatteryHistory({run,second,selected,onSelect}){
 const chart=useMemo(()=>{
  const {frames}=run;
  const samples=frames.flatMap(f=>f.robots.map(r=>r.battery));
  const low=Math.floor(Math.min(...samples)/5)*5;
  const high=Math.max(low+5,Math.ceil(Math.max(...samples)/5)*5);
  const y=value=>28-26*(value-low)/(high-low);
  const duration=frames.at(-1).t;
  const rows=frames[0].robots.map(({id},i)=>{
   const path=frames.map((f,j)=>(j?'L':'M')+(180*f.t/duration).toFixed(2)+' '+y(f.robots[i].battery).toFixed(2)).join(' ');
   return {id,path};
  });
  return {rows,low,high,y,duration};
 },[run]);
 if(!chart.rows.length)return null;
 const x=180*second/chart.duration;
 return <section className="battery-history" aria-label="Battery history by robot">
  <h3>Battery history <small>{chart.low}–{chart.high}%</small></h3>
  {chart.rows.map(({id,path},i)=>{
   const robot=run.frames[second].robots[i];
   const color=batteryColor(robot.battery);
   return <button key={id} aria-pressed={selected===id} onClick={()=>onSelect(id)} aria-label={id+' Battery '+robot.battery.toFixed(1)+'%, '+(robot.charging?'Charging':'Select robot')}>
    <b>{id}</b><svg viewBox="0 0 180 30" preserveAspectRatio="none" aria-hidden="true">
     <defs><linearGradient id={'soc-'+id} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={chart.y(0)} y2={chart.y(100)}>
      {batteryBands.map((band,j)=><React.Fragment key={band.max}><stop offset={(batteryBands[j-1]?.max??0)/100} stopColor={band.color}/><stop offset={band.max/100} stopColor={band.color}/></React.Fragment>)}
     </linearGradient></defs>
     <path d="M0 28H180" stroke="#394b54"/>
     <path d={path} fill="none" stroke={'url(#soc-'+id+')'} strokeWidth="1.6" vectorEffect="non-scaling-stroke"/>
     <line x1={x} x2={x} y1="0" y2="30" stroke="#d6e3eb" opacity=".55"/>
     <circle cx={x} cy={chart.y(robot.battery)} r="2.4" fill={color}/>
    </svg><span style={{color}}>{robot.battery.toFixed(1)}%</span>
   </button>;
  })}
  <div className="battery-axis"><span>00:00</span><span>{new Date(chart.duration*1000).toISOString().slice(14,19)}</span></div>
 </section>;
}
