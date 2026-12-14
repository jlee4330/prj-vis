import {mkdirSync,writeFileSync} from 'node:fs';
import {simulate} from '../src/simulation.js';
const variants=[{name:'baseline',config:{}},{name:'nearest',config:{dispatch:'nearest'}},{name:'larger-fleet',config:{robots:8}},{name:'no-interruption',config:{incident:false}}];
mkdirSync('public/benchmarks',{recursive:true});const results=[];
for(const seed of [42,43,44,45,46])for(const v of variants){const run=simulate({...v.config,seed});results.push({seed,variant:v.name,config:run.config,...run.metrics});writeFileSync(`public/benchmarks/seed-${seed}-${v.name}.json`,JSON.stringify({schemaVersion:1,kind:'synthetic',...run}));}
writeFileSync('public/benchmarks/summary.json',JSON.stringify(results,null,2));
writeFileSync('public/benchmarks/summary.csv',['seed,variant,completed,cycle_seconds,utilization_percent,traffic_wait_robot_seconds,unfinished_jobs',...results.map(r=>[r.seed,r.variant,r.completed,r.cycle,r.utilization,r.wait,r.wip].join(','))].join('\n'));
console.table(results.map(({seed,variant,completed,cycle,wait})=>({seed,variant,completed,leadTime:Math.round(cycle),wait})));
console.log('Generated 20 reproducible runs + JSON/CSV summary in public/benchmarks.');
