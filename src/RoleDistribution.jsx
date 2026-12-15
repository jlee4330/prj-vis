import React,{useMemo} from 'react';

export default function RoleDistribution({run,time,selected,onSelect}){
 const rows=useMemo(()=>{
  const arrivals=run.events.filter(e=>e.type==='unloaded'&&['S2','S3'].includes(run.layout.stations[e.station]?.id));
  return run.frames[0].robots.map(({id})=>({
   id,legs:arrivals.filter(e=>e.robotId===id).map(e=>({t:e.t,site:run.layout.stations[e.station].id}))
  }));
 },[run]);
 const maxTransfers=Math.max(0,...rows.map(row=>row.legs.length));
 const percent=count=>maxTransfers?100*count/maxTransfers:0;
 return <section className="role-distribution" aria-label="Completed transport legs by robot up to the playhead">
  <h2>Transport roles</h2>
  <div className="role-head"><span>Robot</span><span aria-hidden="true"/><span className="role-part">Parts</span><span className="role-pack">Packages</span></div>
  {rows.map(({id,legs})=>{
   let inbound=0,outbound=0;
   for(const leg of legs){
    if(leg.t>time)break;
    if(leg.site==='S2')inbound++;
    if(leg.site==='S3')outbound++;
   }
   return <button key={id} aria-pressed={selected===id} onClick={()=>onSelect(id)} aria-label={id+', '+inbound+' parts transfers, '+outbound+' package transfers'}>
    <b>{id}</b><span className="role-bar" aria-hidden="true"><i style={{width:percent(inbound)+'%'}}/><i style={{width:percent(outbound)+'%'}}/></span>
    <span className="role-part">{inbound}</span><span className="role-pack">{outbound}</span>
   </button>;
  })}
  <div className="role-legend"><span>S1 → S2</span><span>S2 → S3</span></div>
 </section>;
}
