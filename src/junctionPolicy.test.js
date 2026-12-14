import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluatePolicy,firstPassReversal,originalRules} from './fleetPolicy.js';
import {JUNCTION} from './simulation.js';

test('cargo priority reverses a recorded merge order on the same orders',()=>{
 const run=junctionPriority=>evaluatePolicy({seed:43},{...originalRules,junctionPriority}).run;
 const arrival=run('arrival'),cargo=run('cargo');
 assert.deepEqual(arrival.orders,cargo.orders);
 assert.equal(firstPassReversal(arrival,arrival),null);
 const {prior,current}=firstPassReversal(arrival,cargo);
 assert.deepEqual(prior.map(p=>p.key),current.map(p=>p.key).reverse());
 assert.equal(current[0].loaded,true);
 assert.equal(current[0].node,current[1].node);
 assert.ok(current.every(p=>p.wait>=0));
});
test('incident closure blocks priority grants during the closure',()=>{
 const run=evaluatePolicy({seed:42,incidentType:'junction',incidentStart:50,incidentEnd:150},{...originalRules,junctionPriority:'cargo'}).run;
 assert.ok(run.junctionPasses.some(p=>p.node===JUNCTION));
 assert.ok(!run.junctionPasses.some(p=>p.node===JUNCTION&&p.t>=50&&p.t<150));
});

test('changing the roster preserves identities and restores the original run on re-entry',()=>{
 const config={seed:42,duration:140};
 const run=excludedRobots=>evaluatePolicy(config,{...originalRules,excludedRobots});
 const full=run([]),partial=run(['R02']);
 const ids=r=>Object.keys(r.run.trajectory.tracks);
 assert.deepEqual(ids(partial),['R01','R03','R04','R05']);
 assert.equal(partial.run.frames[0].robots[1].home,full.run.frames[0].robots[2].home);
 assert.ok(!partial.run.events.some(event=>event.robotId==='R02'));
 const empty=run(ids(full));
 assert.deepEqual(ids(empty),[]);
 assert.ok(empty.metrics.every(Number.isFinite));
 assert.equal(empty.run.metrics.completed,0);
 assert.deepEqual(run([]).run.trajectory,full.run.trajectory);
});

test('the first outbound assignment waits for packed cargo, even when R01 prefers S2',()=>{
 const {run,assignments}=evaluatePolicy({seed:42},{...originalRules,robotRules:{R01:{jobPriority:'outbound'}}});
 const first=assignments.find(a=>a.robot==='R01');
 assert.notEqual(assignments[0].robot,'R01');
 assert.equal(first.stage,1);
 const packed=run.events.find(e=>e.jobId===first.job&&e.type==='processing_finished');
 assert.ok(packed.t<=first.t);
 assert.ok(run.frames.filter(f=>f.t<first.t).every(f=>f.robots[0].node===f.robots[0].home));
});
test('one robot can start inbound when every active robot prefers S2',()=>{
 for(const robots of [1,3]){
  const {assignments}=evaluatePolicy({robots},{...originalRules,jobPriority:'outbound'});
  assert.equal(assignments[0].stage,0);
  for(const id of new Set(assignments.map(a=>a.robot))){
   if(id!==assignments[0].robot)assert.equal(assignments.find(a=>a.robot===id).stage,1);
  }
  assert.ok(assignments.some(a=>a.stage===1));
 }
});

test('a robot already below its individual return threshold charges before the first dispatch',()=>{
 const config={seed:42},rules={...originalRules,excludedRobots:['R01','R03','R04','R05']};
 const early=evaluatePolicy(config,{...rules,robotRules:{R02:{returnAt:35}}});
 const regular=evaluatePolicy(config,{...rules,robotRules:{R02:{returnAt:20}}});
 assert.equal(regular.assignments[0].t,0);
 assert.ok(early.assignments[0].t>0);
 assert.equal(early.run.frames[0].robots[0].charging,true);
});

test('traffic stop metrics count continuous occupancy waits and exclude unrelated stops',()=>{
 const {run}=evaluatePolicy({seed:42},originalRules);
 const solo=evaluatePolicy({seed:42,robots:1},originalRules).run;
 assert.ok(run.metrics.peerWaitStops>0);
 assert.ok(run.metrics.peerWaitSeconds>=run.metrics.peerWaitStops*.1);
 assert.ok(run.metrics.peerWaitSeconds<=run.metrics.wait+.1);
 assert.equal(solo.metrics.peerWaitStops,0);
 assert.equal(solo.metrics.peerWaitSeconds,0);
});
