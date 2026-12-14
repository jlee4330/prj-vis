import test from 'node:test';
import assert from 'node:assert/strict';
import {simulate,makeOrders,DEFAULT} from './simulation.js';
test('same seed and configuration reproduce complete trajectories',()=>{assert.deepEqual(simulate(),simulate())});
test('interventions preserve exogenous arrivals and processing times',()=>{const a=simulate(),b=simulate({robots:8,dispatch:'nearest',incident:false});assert.deepEqual(a.orders,b.orders);assert.notDeepEqual(a.frames,b.frames);assert.notDeepEqual(makeOrders(42,1200),makeOrders(43,1200))});
test('all conditions conserve released jobs, capacity and monotonic completions',()=>{for(const robots of [2,5,8])for(const buffer of [1,3,6])for(const dispatch of ['fifo','nearest']){const r=simulate({robots,buffer,dispatch});let completed=0;for(const f of r.frames){assert.equal(f.released,f.completed+f.wip);assert.ok(f.completed>=completed);completed=f.completed;for(const s of f.stations.slice(1,-1)){assert.ok(s.queue+s.reserved<=buffer);assert.ok(s.reserved>=0)}const carried=f.robots.filter(x=>x.job).map(x=>x.job);assert.equal(new Set(carried).size,carried.length)}assert.equal(r.metrics.completed,r.jobs.filter(j=>j.status==='complete').length);assert.ok(r.metrics.completed>0)}});
test('incident window has exact duration and no outage when disabled',()=>{const a=simulate(),b=simulate({incident:false});assert.equal(a.frames.filter(f=>f.stations[1].state==='offline').length,160);assert.equal(b.frames.filter(f=>f.stations[1].state==='offline').length,0);assert.ok(b.metrics.completed>=a.metrics.completed)});

test('parked robots charge even above 85 percent until full',()=>{
 const {frames}=simulate();
 let highChargeObserved=false;
 for(let i=1;i<frames.length;i++){
  for(const [index,r] of frames[i].robots.entries()){
   const previous=frames[i-1].robots[index];
   if(r.state!=='idle'||r.node!==r.home||previous.state!=='idle'||previous.node!==r.home)continue;
   assert.equal(r.charging,r.battery<100);
   if(previous.battery<100)assert(r.battery>previous.battery);
   if(previous.battery>85&&r.charging)highChargeObserved=true;
  }
 }
 assert(highChargeObserved);
});
