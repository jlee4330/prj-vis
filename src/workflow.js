import {STATIONS,samplePose,TRUCK_CAPACITY} from './simulation.js';
export const smooth=t=>{const x=Math.max(0,Math.min(1,t));return x*x*(3-2*x)};
export function stationPackagePoint(station,slot=0,stations=STATIONS){const s=stations[station];
 if(station===stations.length-1){
  const side=(slot%2-.5)*.96;
  return {x:s.table.x-s.outward[1]*side,z:s.table.z+s.outward[0]*side,y:1.315+.42*Math.floor(slot/2)};
 }
 const lateral=(slot%3-1)*.85,row=Math.min(1,Math.floor(slot/3))*.8;return{x:s.table.x-s.outward[1]*lateral+s.outward[0]*row,y:1.315,z:s.table.z+s.outward[0]*lateral+s.outward[1]*row}}
export function robotPackagePoint(run,robotId,time){const pose=samplePose(run,robotId,time);return{x:pose.x,y:.91,z:pose.z,heading:pose.heading}}
export function transferAt(run,robotId,time){return run.events.find(e=>e.robotId===robotId&&['pickup_started','handoff_started'].includes(e.type)&&time>=e.t&&time<e.t+e.duration)||null}
export function transferPose(run,event,time){const loading=event.type==='pickup_started',u=Math.max(0,Math.min(1,(time-event.t)/event.duration));const station=stationPackagePoint(event.station,event.slot,run.layout.stations),robot=robotPackagePoint(run,event.robotId,event.t);robot.heading=Math.atan2(Math.sin(robot.heading),Math.cos(robot.heading));if (loading) {
 const progress = smooth((u - .1) / .8);
 return {
  x: station.x + (robot.x - station.x) * progress,
  y: station.y + (robot.y - station.y) * progress,
  z: station.z + (robot.z - station.z) * progress,
  heading: robot.heading * progress,
  owner: u <= .1 ? 'station' : u < .9 ? 'conveyor' : 'robot',
  u
 };
}
const from=loading?station:robot,to=loading?robot:station,v=smooth((u-.15)/.65);const point={x:from.x+(to.x-from.x)*v,y:from.y+(to.y-from.y)*v+Math.sin(Math.PI*v)*.45,z:from.z+(to.z-from.z)*v,heading:loading?v*robot.heading:(1-v)*robot.heading};const home={x:run.layout.stations[event.station].table.x,y:2.2,z:run.layout.stations[event.station].table.z};let tool={x:point.x,y:point.y+.29,z:point.z};if(u<.15){const a=smooth(u/.15);tool={x:home.x+(from.x-home.x)*a,y:home.y+(from.y+.29-home.y)*a,z:home.z+(from.z-home.z)*a}}else if(u>.8){const a=smooth((u-.8)/.2);tool={x:to.x+(home.x-to.x)*a,y:to.y+.29+(home.y-to.y-.29)*a,z:to.z+(home.z-to.z)*a}}return{...point,tool,u,owner:u<.15?(loading?'station':'robot'):u<.8?'gripper':loading?'robot':'station'}}
export function packagePose(run,pkg,time){const event=run.events.find(e=>e.jobId===pkg.id&&['pickup_started','handoff_started'].includes(e.type)&&time>=e.t&&time<e.t+e.duration);if(event)return{...transferPose(run,event,time),transfer:event};
 if(pkg.state==='transit')return{...robotPackagePoint(run,pkg.robotId,time),owner:'robot'};
 if(pkg.state==='loading'||pkg.state==='unloading'){const event=run.events.filter(e=>e.jobId===pkg.id&&['pickup_started','handoff_started'].includes(e.type)&&e.t<=time).at(-1);if(event)return{...transferPose(run,event,time),transfer:event};}
 return{...stationPackagePoint(pkg.stage,pkg.slot,run.layout.stations),heading:0,owner:'station'};
}

export function truckAt(deliveries,time){
 const last=deliveries.findLastIndex(e=>e.t+e.duration<=time);
 if(last<0)return {loads:[],offset:0};
 const start=last-last%TRUCK_CAPACITY;
 const loads=deliveries.slice(start,last+1);
 if(loads.length<TRUCK_CAPACITY)return {loads,offset:0};
 const finished=deliveries[last].t+deliveries[last].duration;
 const cycle=Math.min(12,(deliveries[last+1]?.t??Infinity)-finished);
 const phase=cycle>0?Math.min(1,(time-finished)/cycle):1;
 const outbound=phase<.5;
 const offset=14*smooth(outbound?(phase-.12)/.38:(1-phase)*2);
 return {loads:outbound?loads:[],offset};
}
