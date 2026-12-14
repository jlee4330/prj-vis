import {simulate} from './simulation.js';
import {outcomes,rankFleet} from './policyExperiment.js';
import {RETURN_TO_CHARGE,RESUME_DISPATCH} from './batteryLevel.js';

export const originalRules={excludedRobots:[],junctionPriority:'legacy',robotRules:{},jobPriority:'fifo',avoidTraffic:false,weight:null,returnAt:RETURN_TO_CHARGE,resumeAt:RESUME_DISPATCH};
export const galleryExamples=[
 {id:-1,title:'Nearest pickup',rules:{weight:100}},
 {id:-2,title:'Loaded robots first',rules:{junctionPriority:'cargo'}},
 {id:-3,title:'Early recharge',rules:{robotRules:Object.fromEntries(
  ['R01','R02','R03','R04','R05'].map(id=>[id,{returnAt:35}])
 )}}
];
export const tunedRules={
 ...originalRules,
 junctionPriority:'arrival',
 weight:75,
 returnAt:30,
 robotRules:{
  R01:{jobPriority:'inbound'},
  R04:{jobPriority:'outbound'}
 }
};
export const metricNames=['Completed transfers · jobs','Empty travel to pickup · m','Workload standard deviation · s','20% or less while moving · robot-s'];
export function pickRobot(options,weight){
 return weight===null?options[0]:rankFleet(options,[0,weight,0,100-weight]);
}
export function evaluatePolicy(config,rules){
 const decisions=[],assignments=[];
 const run=simulate({...config,excludedRobots:rules.excludedRobots??[],junctionPriority:rules.junctionPriority,returnAt:rules.returnAt,resumeAt:rules.resumeAt,jobPriority:rules.jobPriority,robotRules:rules.robotRules},{
  selectRobot(scene){
   const leastOccupied=Math.min(...scene.options.map(o=>o.occupied));
   const eligible=rules.avoidTraffic?scene.options.filter(o=>o.occupied===leastOccupied):scene.options;
   const winner=pickRobot(eligible,rules.weight);
   decisions.push({...scene,winner:winner.id});
   return winner.id;
  },
  onAssign:assignment=>assignments.push(assignment)
 });
 const work=run.frames.at(-1).robots.map(r=>r.busy);
 const mean=work.reduce((a,b)=>a+b,0)/Math.max(1,work.length);
 const spread=Math.sqrt(work.reduce((s,v)=>s+(v-mean)**2,0)/Math.max(1,work.length));
 let low=0;
 for(const frame of run.frames.slice(0,-1))low+=frame.robots.filter(r=>r.battery<=20&&r.measuredSpeed>.01).length;
 const metrics=[run.events.filter(e=>e.type==='unloaded').length,outcomes(run,0)[1],spread,low];
 return {run,decisions,assignments,metrics};
}
export function firstDifference(parent,child){
 const a=parent.assignments,b=child.assignments;
 for(let i=0;i<Math.max(a.length,b.length);i++){
  const p=a[i],c=b[i];
  if(p?.t===c?.t&&p?.robot===c?.robot&&p?.job===c?.job&&p?.stage===c?.stage)continue;
  const t=Math.min(p?.t??Infinity,c?.t??Infinity);
  return {t,from:p?.t===t?p:null,to:c?.t===t?c:null};
 }
 return null;
}
export function makeVersion(config,id,parent,rules,evidence){
 rules={...originalRules,...rules};
 return {id,title:id?'P'+id:'Baseline',parent,rules,evidence,...evaluatePolicy(config,rules)};
}

// Match repeated visits by robot, transport leg, incoming lane and occurrence.
export function firstPassReversal(parent,child){
 const a=parent.junctionPasses??[],b=child.junctionPasses??[];
 const aBy=new Map(a.map(p=>[p.key,p])),bBy=new Map(b.map(p=>[p.key,p]));
 let first=null;
 for(const pass of [...a,...b]){
  for(const peer of pass.contenders){
   if(peer===pass.key)continue;
   const ap=aBy.get(pass.key),aq=aBy.get(peer),bp=bBy.get(pass.key),bq=bBy.get(peer);
   if(!ap||!aq||!bp||!bq||(ap.t<aq.t)===(bp.t<bq.t))continue;
   const prior=[ap,aq].sort((x,y)=>x.t-y.t),current=[bp,bq].sort((x,y)=>x.t-y.t);
   if(!first||current[0].t<first.current[0].t)first={prior,current};
  }
 }
 return first;
}
