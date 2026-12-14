// Relationships use the one-second snapshots recorded alongside the trajectory.
export function observedEdges(frame,stations){
 const edges=[];
 const link=(from,to,label,inferred=false)=>edges.push({from,to,label,inferred,key:[from,to,label].join('/')});
 for(const r of frame.robots){
  const station=stations.find(s=>s.node===r.target);
  const action={loading:'Loading',unloading:'Unloading',pickup:'Going to pickup',loaded:'Transporting'}[r.state];
  if(station&&action)link(r.id,station.id,action);
  if(r.charging||r.state==='returning')link(r.id,'Charging '+r.id.slice(1),r.charging?'Charging':'Returning');
  if(!r.waiting)continue;
  if(r.waitReason!=='occupied'){
   link(r.id,'Junction',r.waitReason==='junction-signal'?'Red light':'Closure');
   continue;
  }
  if(r.waitPeer){link(r.id,r.waitPeer,'Yielding');continue}
  const [next,dock]=r.path;
  const targets=[next];
  if(stations.some(s=>s.node===dock))targets.push(dock);
  const blockers=frame.robots.filter(peer=>peer!==r&&targets.some(n=>n!=null&&(peer.node===n||peer.edge?.to===n)));
  if(blockers.length)for(const peer of blockers)link(r.id,peer.id,'Yielding',true);
  else link(r.id,'Aisle','Blocked');
 }
 return edges;
}

export function interactionTimeline(run){
 let prior=new Map();
 return run.frames.map(frame=>{
  const edges=observedEdges(frame,run.layout.stations).map(e=>({...e,since:prior.get(e.key)??frame.t}));
  prior=new Map(edges.map(e=>[e.key,e.since]));
  return edges;
 });
}
