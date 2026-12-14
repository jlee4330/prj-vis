import {RETURN_TO_CHARGE,RESUME_DISPATCH} from './batteryLevel.js';
// Synthetic factory logistics. Continuous motion at 10 Hz, event/state snapshots at 1 Hz.
export const TRUCK_CAPACITY=4;
export const DEFAULT={seed:42,robots:5,buffer:4,dispatch:'fifo',incident:true,junctionControl:true,duration:600};
export const STATIONS=[
 {id:'S1',name:'Inbound',sub:'Inbound parts',x:780,y:263,color:'#79909e',outward:[0,1]},
 {id:'S2',name:'Packing',sub:'Parts packing',x:150,y:263,color:'#7583d6',outward:[0,-1]},
 {id:'S3',name:'Delivery desk',sub:'Shipping dock',x:465,y:398,color:'#79909e',outward:[1,0]},
];
export const LOOP=[...Array.from({length:14},(_,i)=>({x:150+i*45,y:128})),...Array.from({length:6},(_,i)=>({x:780,y:128+i*45})),...Array.from({length:14},(_,i)=>({x:780-i*45,y:398})),...Array.from({length:6},(_,i)=>({x:150,y:398-i*45}))];
export const world=p=>({x:(p.y-263)/28,z:(p.x-465)/22});
export const EDGES=Array.from({length:40},(_,i)=>[i,(i+1)%40]);
const nodeAt=(x,y)=>{const n=LOOP.findIndex(p=>p.x===x&&p.y===y);if(n>=0)return n;LOOP.push({x,y});return LOOP.length-1};
for(const points of [Array.from({length:7},(_,i)=>[465,128+i*45]),Array.from({length:15},(_,i)=>[780-i*45,263])])for(let i=1;i<points.length;i++)EDGES.push([nodeAt(...points[i-1]),nodeAt(...points[i])]);
export const JUNCTION=LOOP.findIndex(p=>p.x===465&&p.y===263);
// A 1.50 m vehicle noses up to the 2.40 m table with a 0.10 m clearance.
for (const station of STATIONS) {
 const [dx,dz]=station.outward;
 station.anchor=nodeAt(station.x,station.y);
 const approach=world(LOOP[station.anchor]);
 const spurLength=dz===0?2.5:1.95;
 station.dock={x:approach.x+spurLength*dx,z:approach.z+spurLength*dz};
 station.node=nodeAt(station.dock.z*22+465,station.dock.x*28+263);
 EDGES.push([station.anchor,station.node],[station.node,station.anchor]);
 station.table={x:station.dock.x+2.05*dx,z:station.dock.z+2.05*dz};
 station.arm={x:station.dock.x+.85*dx-1.05*dz,z:station.dock.z+.85*dz+1.05*dx};
}
// Charging bays branch outward from the upper aisle in the top view.
export const PARKING=[690,600,510,330,240,735,645,195].map(x=>{
 const anchor=nodeAt(x,128), node=nodeAt(x,128-3.5*28);
 EDGES.push([anchor,node],[node,anchor]);
 return node;
});
// Merge points have at least two inbound lanes and three distinct neighbours.
const mergeNodes=new Set(LOOP.flatMap((_,i)=>{
 const incoming=EDGES.filter(([,to])=>to===i).map(([from])=>from);
 const outgoing=EDGES.filter(([from])=>from===i).map(([,to])=>to);
 return incoming.length>1&&new Set([...incoming,...outgoing]).size>=3?[i]:[];
}));
function signalBlocks(config,t,from,to){
 if(!config.junctionControl||to!==JUNCTION||['arrival','cargo'].includes(config.junctionPriority))return false;
 const horizontal=LOOP[from].y===LOOP[to].y,phase=t%30;
 return !(horizontal?phase<12:phase>=15&&phase<27);
}
const cache=new Map();
export function routeNodes(start,target){if(target===null)return [];const key=`${start}-${target}`;if(cache.has(key))return [...cache.get(key)];const q=[[start]],seen=new Set([start]);while(q.length){const path=q.shift(),n=path.at(-1);if(n===target){const result=path.slice(1);cache.set(key,result);return [...result]}for(const [,next]of EDGES.filter(e=>e[0]===n)){if(!seen.has(next)){seen.add(next);q.push([...path,next])}}}return []}
function rng(seed){let x=seed>>>0;return()=>{x=(Math.imul(1664525,x)+1013904223)>>>0;return x/4294967296}}
export function makeOrders(seed,duration){const rand=rng(seed);let t=0;const out=[];while(t<duration-80){out.push({id:`J${String(out.length+1).padStart(3,'0')}`,release:t,times:[0,9+Math.floor(rand()*9),0]});t+=23+Math.floor(rand()*8)+(out.length%5===0?22:0)}return out}
const distance=(a,b)=>{let p=world(LOOP[a]),total=0;for(const node of routeNodes(a,b)){const q=world(LOOP[node]);total+=Math.hypot(q.x-p.x,q.z-p.z);p=q}return total};
const TRANSFER=7,DT=.1,VMAX=1.2,ACCEL=.65;
const round=n=>Math.round(n*1e4)/1e4;
export function simulate(input={},experiment=null){
 const config={...DEFAULT,...input},orders=makeOrders(config.seed,config.duration);
 const jobs=orders.map(o=>({...o,stage:0,status:'unreleased',entered:0,remaining:0,assigned:false,robot:null,completed:null,processStarted:null,slot:0}));
 const robots=Array.from({length:config.robots},(_,i)=>{const node=PARKING[i],p=world(LOOP[node]);return{id:`R${String(i+1).padStart(2,'0')}`,home:node,battery:[78,32,34,48,38][i]??70,charging:false,needsCharge:false,node,previousNode:node,worldX:p.x,worldZ:p.z,heading:-Math.PI/2,speed:0,state:'idle',job:null,target:null,path:[],edge:null,wait:0,busy:0,moves:0,waiting:false,waitReason:null,serviceStart:null,serviceEnd:null,station:null}}).filter(r=>!config.excludedRobots?.includes(r.id));
 // Check the starting charge before the first dispatch decision.
 for(const r of robots){
  r.needsCharge=r.battery<=(config.robotRules?.[r.id]?.returnAt??config.returnAt??RETURN_TO_CHARGE);
 }
 const frames=[],events=[],heat=Array(LOOP.length).fill(0),reservations=STATIONS.map(()=>0),tracks=Object.fromEntries(robots.map(r=>[r.id,[]]));let completed=0;const previousWait=robots.map(()=>0);
 const peerWaiters=new Set();
 let peerWaitSteps=0,peerWaitStops=0;
 const junctionPasses=[],requests=new Map(),visits=new Map();
 const freeSlot=s=>{const used=new Set(jobs.filter(j=>j.stage===s&&['queued','ready','loading'].includes(j.status)).map(j=>j.slot));let n=0;while(used.has(n))n++;return n};
 const queue=s=>jobs.filter(j=>j.stage===s&&['queued','ready'].includes(j.status));
 const jobPriority=r=>config.robotRules?.[r.id]?.jobPriority??config.jobPriority;
 const awaitingFirstOutbound=new Set(robots.filter(r=>jobPriority(r)==='outbound').map(r=>r.id));
 const needsInboundStarter=robots.length>0&&awaitingFirstOutbound.size===robots.length;
 let started=false;
 function availableJobs(robot){
  let ready=jobs.filter(j=>j.status==='ready'&&!j.assigned&&(j.stage+1===STATIONS.length-1||queue(j.stage+1).length+reservations[j.stage+1]<config.buffer));
  if(awaitingFirstOutbound.has(robot.id)&&!(needsInboundStarter&&!started)){
   ready=ready.filter(j=>j.stage===1);
  }else if(robots.some(r=>r!==robot&&awaitingFirstOutbound.has(r.id)&&r.state==='idle'&&!r.needsCharge)){
   ready=ready.filter(j=>j.stage!==1);
  }
  const priority=jobPriority(robot);
  const preferred=priority==='inbound'?0:priority==='outbound'?1:null;
  return ready.sort((a,b)=>{
   if(preferred!==null&&a.stage!==b.stage)return Number(b.stage===preferred)-Number(a.stage===preferred);
   if(config.dispatch==='nearest'){
    const difference=distance(robot.node,STATIONS[a.stage].node)-distance(robot.node,STATIONS[b.stage].node);
    if(difference)return difference;
   }
   return a.release-b.release;
  });
 }
 const recordEvent=(t,type,j,r,station)=>events.push({id:`${type}-${j.id}-${station}-${round(t)}`,t:round(t),type,jobId:j.id,robotId:r?.id||null,station,slot:type==='handoff_started'?r.deliverySlot:j.slot,duration:['pickup_started','handoff_started'].includes(type)?TRANSFER:undefined,source:'observed',title:type});
 const go=(r,target,state)=>{r.dockedSince=null;r.target=target;r.path=routeNodes(r.node,target);r.state=state;r.edge=null;};
 for(let step=0;step<=Math.round(config.duration/DT);step++){
  const t=round(step*DT);
  const start=config.incidentStart??360,end=config.incidentEnd??520;
  const interrupted=config.incident&&t>=start&&t<end;
  const closedJunction=config.incidentType==='junction'&&interrupted;
  const outage=interrupted&&!closedJunction;
  if(config.incident&&t===start)events.push({id:'outage',t,end,type:'incident',station:closedJunction?null:1,title:closedJunction?'Junction closed':'Packing cell paused',source:'scenario'});
  if(config.incident&&t===end)events.push({id:'recovery',t,type:'recovery',station:config.incidentType==='junction'?null:1,title:config.incidentType==='junction'?'Junction reopened':'Packing cell resumed',source:'observed'});
  for(const j of jobs)if(j.status==='unreleased'&&j.release<=t){j.slot=freeSlot(0);j.status='ready';j.entered=t;recordEvent(t,'released',j,null,0)}
  for(let s=1;s<STATIONS.length-1;s++){const active=queue(s).find(j=>j.status==='queued');if(active&&!(s===1&&outage)){if(active.processStarted===null){active.processStarted=t;recordEvent(t,'processing_started',active,null,s)}active.remaining=Math.max(0,active.remaining-DT);if(active.remaining<.00001){active.packed=true;active.status='ready';active.entered=t;recordEvent(t,'processing_finished',active,null,s)}}}
  const contenders=new Map();
  for(const r of robots){
   const approaching=r.edge&&r.edge.length-r.edge.progress<=1.5;
   const from=r.edge?r.edge.to:r.node,node=r.edge?r.path[1]:r.path[0];
   if((r.edge&&!approaching)||!mergeNodes.has(node)){requests.delete(r.id);continue}
   let request=requests.get(r.id);
   if(!request||request.node!==node){
    const trip=[r.id,r.job??'home',r.state,from,node].join('/');
    const visit=(visits.get(trip)??0)+1;
    visits.set(trip,visit);
    request={id:r.id,key:trip+'/'+visit,node,arrival:t,wait:0,loaded:r.state==='loaded'};
    requests.set(r.id,request);
   }
   if(signalBlocks(config,t,from,node)||closedJunction&&node===JUNCTION)continue;
   const after=r.path[r.edge?2:1];
   if(STATIONS.some(s=>s.node===after)&&robots.some(o=>o!==r&&(o.node===after||o.edge?.to===after)))continue;
   if(!contenders.has(node))contenders.set(node,[]);
   contenders.get(node).push(request);
  }
  for(const group of contenders.values())group.sort((a,b)=>
   (config.junctionPriority==='cargo'?Number(b.loaded)-Number(a.loaded):0)||a.arrival-b.arrival||a.id.localeCompare(b.id));
  const turnOrder=experiment?.selectRobot?[...robots]:robots;
  for(let turn=0;turn<turnOrder.length;turn++){
   let r=turnOrder[turn];
   if(experiment?.selectRobot&&r.state==='idle'&&!r.needsCharge){
    const nextJob=availableJobs(r)[0];
    if(nextJob){
     const available=turnOrder.slice(turn).filter(other=>other.state==='idle'&&!other.needsCharge&&availableJobs(other)[0]?.id===nextJob.id);
     if(available.length>1){
      const target=STATIONS[nextJob.stage].node;
      const options=available.map(other=>{
       const path=routeNodes(other.node,target),meters=distance(other.node,target);
       const occupied=path.filter(n=>robots.some(peer=>peer!==other&&(peer.node===n||peer.edge?.to===n))).length;
       const phaseAtEntry=(t+distance(other.node,JUNCTION)/VMAX)%30;
       const signalDelay=config.junctionControl&&(!config.junctionPriority||config.junctionPriority==='legacy')&&path.includes(JUNCTION)&&phaseAtEntry>=27?30-phaseAtEntry:0;
       return {id:other.id,meters,busy:other.busy,occupied,eta:meters/VMAX+signalDelay};
      });
      const selected=experiment.selectRobot({t,station:nextJob.stage,job:nextJob.id,options});
      const index=turnOrder.findIndex((other,i)=>i>=turn&&other.id===selected);
      if(index>turn){turnOrder[turn]=turnOrder[index];turnOrder[index]=r;r=turnOrder[turn]}
     }
    }
   }
   r.waiting=false;r.waitReason=null;r.waitPeer=null;
   if(r.state==='loading'||r.state==='unloading'){
    r.speed=0;r.busy+=DT;const j=jobs.find(j=>j.id===r.job);
    if(t>=r.serviceEnd-.00001){
     if(r.state==='loading'){j.status='transit';recordEvent(t,'loaded',j,r,j.stage);go(r,STATIONS[j.stage+1].node,'loaded')}
     else{j.stage++;j.slot=r.deliverySlot;reservations[j.stage]--;j.assigned=false;j.robot=null;j.entered=t;j.remaining=j.times[j.stage];j.processStarted=null;j.status=j.stage===STATIONS.length-1?'complete':'queued';if(j.stage===STATIONS.length-1){j.completed=t;completed++}recordEvent(t,'unloaded',j,r,j.stage);r.job=null;r.state='idle';r.target=null;r.path=[];r.station=null}
     r.serviceStart=null;r.serviceEnd=null;continue;
    }else continue;
   }
   if(r.state==='idle'){
    const candidates=r.needsCharge?[]:availableJobs(r);
    if(experiment?.choose&&candidates.length&&t>experiment.at){
     const options=candidates.map(j=>({id:j.id,stage:j.stage,age:t-j.release,meters:distance(r.node,STATIONS[j.stage].node)}));
     const choice=experiment.choose({t,robot:r.id,options});
     const index=candidates.findIndex(j=>j.id===choice);
     if(index>0)candidates.unshift(candidates.splice(index,1)[0]);
    }
    if(candidates.length){const j=candidates[0];started=true;awaitingFirstOutbound.delete(r.id);experiment?.onAssign?.({t,robot:r.id,job:j.id,stage:j.stage});j.assigned=true;j.robot=r.id;reservations[j.stage+1]++;r.job=j.id;go(r,STATIONS[j.stage].node,'pickup')}
    else if(r.node!==r.home)go(r,r.home,'returning');
   }
   if(['pickup','loaded','returning'].includes(r.state)){
    if(r.state!=='returning')r.busy+=DT;
    if(r.path.length===0&&!r.edge){
     r.speed=0;
     if(r.state==='returning'){r.state='idle';r.target=null;continue}
     const j=jobs.find(j=>j.id===r.job),loading=r.state==='pickup';
     const site=STATIONS[loading?j.stage:j.stage+1];
     if(r.node!==site.node||Math.hypot(r.worldX-site.dock.x,r.worldZ-site.dock.z)>.001){
      throw new Error(`Invalid docking position for ${r.id} at ${site.id}`);
     }
     const heading=Math.atan2(-site.outward[0],-site.outward[1]);
     const turn=Math.atan2(Math.sin(heading-r.heading),Math.cos(heading-r.heading));
     if(Math.abs(turn)>.001){
      r.heading+=Math.max(-2.3*DT,Math.min(2.3*DT,turn));
      continue;
     }
     r.dockedSince??=t;
     if(t-r.dockedSince<.6)continue;
     r.state=loading?'loading':'unloading';r.serviceStart=t;r.serviceEnd=round(t+TRANSFER);r.station=loading?j.stage:j.stage+1;if(!loading)r.deliverySlot=r.station===STATIONS.length-1?completed%TRUCK_CAPACITY:freeSlot(r.station);j.status=loading?'loading':'unloading';recordEvent(t,loading?'pickup_started':'handoff_started',j,r,r.station);continue;
    }
    const next=r.path[0],a=world(LOOP[r.node]),b=world(LOOP[next]);
    if(!r.edge){
     const occupied=robots.some(o=>o!==r&&(o.node===next||o.edge?.to===next||(o.edge?.from===next&&o.edge?.to===r.node)));
     const dockNext=r.path[1];const dockBlocked=STATIONS.some(s=>s.node===dockNext)&&robots.some(o=>o!==r&&(o.node===dockNext||o.edge?.to===dockNext));
     const group=contenders.get(next)??[],winner=group[0];
     const yieldTo=config.junctionPriority&&config.junctionPriority!=='legacy'&&winner&&winner.id!==r.id;
     const signal=signalBlocks(config,t,r.node,next);
     if(occupied||dockBlocked||signal||(closedJunction&&next===JUNCTION)||yieldTo){
      r.speed=Math.max(0,r.speed-ACCEL*DT);r.waiting=true;
      r.waitReason=closedJunction&&next===JUNCTION?'junction-closure':signal?'junction-signal':'occupied';
      r.waitPeer=r.waitReason==='occupied'?(robots.find(o=>o!==r&&(o.node===next||o.edge?.to===next))?.id??(yieldTo?winner.id:null)):null;
      const request=requests.get(r.id);
      if(request?.node===next)request.wait=round(request.wait+DT);
      r.wait+=DT;continue;
     }
     const request=requests.get(r.id);
     if(request&&request.node===next){
      junctionPasses.push({...request,t,contenders:group.map(c=>c.key)});
      requests.delete(r.id);
     }
     r.edge={from:r.node,to:next,length:Math.hypot(b.x-a.x,b.z-a.z),progress:0};
    }
    const edge=r.edge,remaining=edge.length-edge.progress,nextAfter=r.path[1];
    let limit=VMAX;
    if(nextAfter===undefined)limit=Math.min(limit,Math.sqrt(2*ACCEL*Math.max(.015,remaining)));
    else{const c=world(LOOP[nextAfter]),v1=[b.x-a.x,b.z-a.z],v2=[c.x-b.x,c.z-b.z],dot=(v1[0]*v2[0]+v1[1]*v2[1])/(Math.hypot(...v1)*Math.hypot(...v2));if(dot<.9&&remaining<.75)limit=.48;}
    // Anticipate occupied/signal-controlled downstream nodes before entering the stop line.
    if(nextAfter!==undefined){const downstreamOccupied=robots.some(o=>o!==r&&(o.node===nextAfter||o.edge?.to===nextAfter));const crosses=nextAfter===JUNCTION;const red=signalBlocks(config,t,next,nextAfter);if(downstreamOccupied||red||(crosses&&closedJunction))limit=Math.min(limit,Math.sqrt(2*ACCEL*Math.max(.015,remaining)));}
    r.speed+=Math.max(-ACCEL*DT,Math.min(ACCEL*DT,limit-r.speed));edge.progress=Math.min(edge.length,edge.progress+Math.max(.04,r.speed)*DT);
    const u=edge.progress/edge.length;r.worldX=a.x+(b.x-a.x)*u;r.worldZ=a.z+(b.z-a.z)*u;
    const heading=Math.atan2(-(b.x-a.x),-(b.z-a.z)),angle=Math.atan2(Math.sin(heading-r.heading),Math.cos(heading-r.heading));r.heading+=Math.max(-2.3*DT,Math.min(2.3*DT,angle));
    if(edge.progress>=edge.length-.00001){r.previousNode=r.node;r.node=next;r.path.shift();r.moves++;r.edge=null;}
   }
  }
  if(t<config.duration){
   for(const r of robots){
    if(r.waitReason==='occupied'){
     peerWaitSteps++;
     if(!peerWaiters.has(r.id)){peerWaiters.add(r.id);peerWaitStops++}
    }else peerWaiters.delete(r.id);
   }
  }
  for(const r of robots){const prev=tracks[r.id].at(-1);r.measuredSpeed=prev?Math.hypot(r.worldX-prev[0],r.worldZ-prev[1])/DT:0;const traveled=r.measuredSpeed>.001?r.measuredSpeed*DT:0;
   r.charging=r.state==='idle'&&r.node===r.home&&traveled===0&&r.battery<100;
   if(prev)r.battery=Math.max(0,Math.min(100,r.battery-traveled*.08+(r.charging?.35*DT:0)));
   const localRules=config.robotRules?.[r.id];
   if(r.battery<=(localRules?.returnAt??config.returnAt??RETURN_TO_CHARGE))r.needsCharge=true;
   else if(r.charging&&r.battery>=(localRules?.resumeAt??config.resumeAt??RESUME_DISPATCH))r.needsCharge=false;
   if(r.battery>=100)r.charging=false;
   tracks[r.id].push([round(r.worldX),round(r.worldZ),round(r.heading),round(r.measuredSpeed)]);}
  if(step%10===0){
   const snapshots=robots.map((r,i)=>{const wait=round(r.wait),waitDelta=round(wait-previousWait[i]);previousWait[i]=wait;heat[r.node]+=waitDelta;return{...r,battery:round(r.battery),speed:round(r.measuredSpeed),edge:r.edge?{...r.edge}:null,path:[...r.path],wait,waitDelta,worldX:round(r.worldX),worldZ:round(r.worldZ)}});
   frames.push({t,completed,released:jobs.filter(j=>j.status!=='unreleased').length,wip:jobs.filter(j=>!['unreleased','complete'].includes(j.status)).length,robots:snapshots,
    stations:STATIONS.map((s,i)=>{const active=queue(i).find(j=>j.status==='queued');return{id:s.id,queue:queue(i).length,reserved:reservations[i],activeJob:active?.id||null,remaining:active?.remaining||0,state:i===1&&outage?'offline':active?'processing':queue(i).length?'ready':'idle'}}),
    packages:jobs.filter(j=>j.status!=='unreleased').map(j=>({id:j.id,stage:j.stage,state:j.status,packed:Boolean(j.packed),robotId:j.robot,station:j.stage,remaining:round(j.remaining),processStarted:j.processStarted,slot:j.slot,completed:j.completed}))});
  }
 }
 const parking=robots.map(r=>r.home);
 const nodeCount=PARKING[0]+config.robots;
 const layoutNodes=LOOP.slice(0,nodeCount).map((p,id)=>({id,...world(p)}));
 const layoutEdges=EDGES.filter(([from,to])=>from<nodeCount&&to<nodeCount);
 heat.forEach((v,i)=>heat[i]=round(v));const done=jobs.filter(j=>j.completed!==null);return{schemaVersion:3,kind:'synthetic',units:{time:'seconds',position:'model meters',heading:'radians'},model:{maxSpeed:VMAX,acceleration:ACCEL,cornerSpeed:.48,transferSeconds:TRANSFER,angularRate:2.3},layout:{stations:STATIONS.map(({x,y,...s})=>s),nodes:layoutNodes,edges:layoutEdges,parking},trajectory:{sampleInterval:DT,columns:['x','z','heading','speed'],tracks},config,orders,frames,events,junctionPasses,heat:heat.slice(0,nodeCount),jobs,metrics:{completed,peerWaitSeconds:round(peerWaitSteps*DT),peerWaitStops,cycle:done.length?done.reduce((s,j)=>s+j.completed-j.release,0)/done.length:0,utilization:100*robots.reduce((s,r)=>s+r.busy,0)/((config.duration+DT)*Math.max(1,robots.length)),wait:round(heat.reduce((s,v)=>s+v,0)),wip:frames.at(-1).wip}};
}
export function samplePose(run,id,time){const track=run.trajectory?.tracks[id];if(!track)return null;const t=Math.max(0,Math.min(track.length-1,time/run.trajectory.sampleInterval)),i=Math.floor(t),u=t-i,a=track[i],b=track[Math.min(i+1,track.length-1)];const angle=Math.atan2(Math.sin(b[2]-a[2]),Math.cos(b[2]-a[2]));return{x:a[0]+(b[0]-a[0])*u,z:a[1]+(b[1]-a[1])*u,heading:a[2]+angle*u,speed:a[3]+(b[3]-a[3])*u}}
export function stateSegments(frames,id){const out=[];for(const f of frames){const state=f.robots.find(r=>r.id===id).state,p=out.at(-1);if(p?.state===state)p.end=f.t;else out.push({start:f.t,end:f.t,state})}return out}

export function remainingRoute(run,id,time){const r=run.frames[Math.min(run.frames.length-1,Math.floor(time))].robots.find(r=>r.id===id);const path=[...r.path],p=samplePose(run,id,time);if(path.length){const a=world(LOOP[r.node]),b=world(LOOP[path[0]]),dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz);const along=((p.x-a.x)*dx+(p.z-a.z)*dz)/l;if(along>=l-.0002)path.shift()}return path}
