import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {simulate,samplePose,STATIONS} from './simulation.js';
import {transferPose,stationPackagePoint,packagePose} from './workflow.js';
const run=simulate();
test('10 Hz trajectories have bounded continuous motion with no parking teleports',()=>{for(const [id,track]of Object.entries(run.trajectory.tracks)){assert.equal(track.length,run.config.duration/run.trajectory.sampleInterval+1);let movingSamples=0;for(let i=1;i<track.length;i++){const a=track[i-1],b=track[i];const d=Math.hypot(b[0]-a[0],b[1]-a[1]);assert.ok(d<=.1202,`${id} jumps ${d} m at ${i/10}s`);assert.ok(b.every(Number.isFinite));if(d>.001)movingSamples++}assert.ok(movingSamples>1000);}});
test('sub-frame pose interpolation is deterministic and independent of playback speed',()=>{const p=samplePose(run,'R01',54.35),a=samplePose(run,'R01',54.3),b=samplePose(run,'R01',54.4);assert.ok(Math.abs(p.x-(a.x+b.x)/2)<1e-6);assert.ok(Math.abs(p.z-(a.z+b.z)/2)<1e-6);assert.deepEqual(p,samplePose(run,'R01',54.35));});
test('a transferred package has one owner and moves continuously from AGV to processing table',()=>{for(const e of run.events.filter(e=>e.type==='handoff_started')){const a=transferPose(run,e,e.t),b=transferPose(run,e,e.t+e.duration),dock=STATIONS[e.station].dock,target=stationPackagePoint(e.station,e.slot);assert.equal(a.owner,'robot');assert.equal(b.owner,'station');assert.ok(Math.hypot(a.x-dock.x,a.z-dock.z)<.001);assert.ok(Math.hypot(b.x-target.x,b.z-target.z)<.001);let prev=a;for(let u=0;u<=7;u+=.1){const p=transferPose(run,e,e.t+u);assert.ok(Math.hypot(p.x-prev.x,p.y-prev.y,p.z-prev.z)<.23);prev=p}}});
test('processing starts after handoff completes, without duplicated package ids',()=>{for(const frame of run.frames){assert.equal(new Set(frame.packages.map(p=>p.id)).size,frame.packages.length);for(const p of frame.packages){if(p.state==='transit'){const robot=frame.robots.find(r=>r.id===p.robotId);assert.equal(robot.job,p.id);assert.equal(robot.state,'loaded')}}}for(const e of run.events.filter(e=>e.type==='processing_started')){const handoff=run.events.find(h=>h.type==='handoff_started'&&h.jobId===e.jobId&&h.station===e.station);assert.ok(handoff);assert.ok(e.t>=handoff.t+handoff.duration-.0001)}});
test('shipped JSON contains exactly the generated trajectories and workflow',()=>{const json=JSON.parse(fs.readFileSync('public/data/factory-run-042.json','utf8'));assert.equal(json.schemaVersion,3);assert.deepEqual(json.trajectory,run.trajectory);assert.deepEqual(json.events,JSON.parse(JSON.stringify(run.events)));});

test('pickup slides down the conveyor onto the deck without an arm lift',()=>{
 for(const event of run.events.filter(e=>e.type==='pickup_started')){
  const at=u=>transferPose(run,event,event.t+u*event.duration);
  const start=at(0),end=at(1);
  assert.equal(start.owner,'station');
  assert.equal(at(.5).owner,'conveyor');
  assert.equal(end.owner,'robot');
  let previousY=start.y;
  for(let step=1;step<=20;step++){
   const p=at(step/20);
   assert.ok(p.y<=previousY+1e-8 && p.y>=end.y-1e-8);
   previousY=p.y;
  }
 }
});

test('each vehicle stays parked facing its station throughout the transfer and the wrist is within rigid-link reach',()=>{
 for(const e of run.events.filter(e=>['pickup_started','handoff_started'].includes(e.type))){
  const station=STATIONS[e.station];
  for(let i=0;i<=e.duration*10;i++){
   const time=e.t+i/10,pose=samplePose(run,e.robotId,time);
   assert.ok(Math.hypot(pose.x-station.dock.x,pose.z-station.dock.z)<.001);
   assert.ok(-Math.sin(pose.heading)*station.outward[0]-Math.cos(pose.heading)*station.outward[1]>.99);
   if(e.type==='handoff_started'){
    const {tool}=transferPose(run,e,time);
    assert.ok(Math.hypot(tool.x-station.arm.x,tool.y-.9,tool.z-station.arm.z)<3.099);
   }
  }
 }
});
