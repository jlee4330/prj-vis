import {simulate} from './simulation.js';

export function prepareExperiment(config){
 const decisions=[];
 simulate(config,{at:-1,choose(decision){
  decisions.push(decision);
  return decision.options[0].id;
 }});
 const options=decisions.flatMap(d=>d.options);
 return {decisions,maxAge:Math.max(1,...options.map(o=>o.age)),maxDistance:Math.max(1,...options.map(o=>o.meters))};
}

export function score(option,weight,scale){
 return (1-weight)*option.age/scale.maxAge-weight*option.meters/scale.maxDistance;
}

export function choose(options,weight,scale){
 return options.reduce((best,o)=>score(o,weight,scale)>score(best,weight,scale)?o:best);
}

export function executeExperiment(config,at,weight,scale){
 let divergence=null;
 const run=simulate(config,{at,choose({t,options}){
  const winner=choose(options,weight,scale);
  if(divergence===null&&winner.id!==options[0].id)divergence=t;
  return winner.id;
 }});
 return {run,at,weight,divergence};
}

export function outcomes(run,at){
 const finished=run.jobs.filter(j=>j.completed!==null&&j.completed>at);
 const ready=new Map(run.events.filter(e=>e.type==='processing_finished').map(e=>[e.jobId,e.t]));
 const waits=run.events.filter(e=>e.station===1&&e.type==='pickup_started'&&e.t>at).map(e=>e.t-ready.get(e.jobId));
 // Attribute each 10 Hz displacement to the pickup leg between dispatch and docking.
 // Dispatch flags are stored in 1 Hz snapshots, so this distance is an estimate.
 let empty=0;
 for(const frame of run.frames.slice(Math.floor(at),-1)){
  for(const r of frame.robots){
   if(r.state!=='pickup')continue;
   const track=run.trajectory.tracks[r.id];
   for(let i=Math.max(frame.t*10+1,Math.floor(at*10)+1);i<=(frame.t+1)*10;i++)empty+=track[i][3]*.1;
  }
 }
 return [finished.length,empty,waits.length?waits.reduce((a,b)=>a+b,0)/waits.length:null,run.metrics.wip];
}

export function fleetDecisionScenes(config){
 const scenes=[];
 simulate(config,{selectRobot(scene){
  scenes.push(scene);
  return scene.options[0].id;
 }});
 return scenes;
}

export const objectives=['Task completion','Travel efficiency','Congestion avoidance','Teammate support'];
export const initialWeights=[50,30,10,10];
export function meanWeights(rows){
 return initialWeights.map((_,i)=>rows.reduce((sum,row)=>sum+row.weights[i],0)/rows.length);
}
export function rankFleet(options,weights){
 const keys=['eta','meters','occupied','busy'];
 const scores=options.map(()=>0);
 keys.forEach((key,i)=>{
  const values=options.map(o=>o[key]),min=Math.min(...values),range=Math.max(...values)-min;
  if(range)values.forEach((v,j)=>{scores[j]+=weights[i]*(v-min)/range});
 });
 return options[scores.indexOf(Math.min(...scores))];
}
export function updateFleetPolicy(config,feedback){
 if(!feedback.length)throw new Error('Feedback required');
 const weights=meanWeights(feedback);
 let firstChange=null;
 const run=simulate(config,{selectRobot({t,options}){
  const picked=rankFleet(options,weights);
  if(firstChange===null&&picked!==options[0])firstChange=t;
  return picked.id;
 }});
 return {run,weights,firstChange,count:feedback.length};
}
