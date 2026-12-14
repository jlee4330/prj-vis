// Relationships use the one-second snapshots recorded alongside the trajectory.
export function observedEdges(frame,stations){
 const edges=[];
 const link=(from,to,label,inferred=false)=>edges.push({from,to,label,inferred,key:[from,to,label].join('/')});
 for(const r of frame.robots){
  const station=stations.find(s=>s.node===r.target);
  const action={loading:'Loading',unloading:'Unloading',pickup:'Going to pickup',loaded:'Transporting'}[r.state];
  const toCharger=r.charging||r.state==='returning';
  const destination=toCharger?'Charging '+r.id.slice(1):station?.id;
  const signalWait=r.waiting&&r.waitReason==='junction-signal';
  const closureWait=r.waiting&&r.waitReason==='junction-closure';
  const activity=toCharger?(r.charging?'Charging':'Returning'):action;
  if(destination&&activity){
   link(r.id,destination,signalWait?'Waiting at signal':closureWait?'Waiting for reopening':activity);
  }
  if(!r.waiting||r.waitReason!=='occupied')continue;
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
