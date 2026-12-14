import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
// Original, procedural assets. Dimensions are meters for visual design, not calibrated telemetry.
const mat=(color,metalness=.2,roughness=.5)=>new THREE.MeshStandardMaterial({color,metalness,roughness});
export const materials={ivory:mat('#dce2e4',.55,.34),white:mat('#eef1f0',.35,.4),dark:mat('#1a222b',.65,.4),rubber:mat('#10151a',.05,.9),steel:mat('#67727e',.8,.3),blue:mat('#233851',.7,.4),orange:mat('#cd8b32',.45,.5),cardboard:mat('#80735e',.1,.9),pallet:mat('#665943',.05,.95),green:new THREE.MeshStandardMaterial({color:'#9dd8b6',emissive:'#468965',emissiveIntensity:.6}),light:new THREE.MeshStandardMaterial({color:'#bed9ec',emissive:'#a8cce5',emissiveIntensity:2})};
function mesh(group,geometry,material,x=0,y=0,z=0){const m=new THREE.Mesh(geometry,material);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;group.add(m);return m}
function box(g,w,h,d,m,x=0,y=0,z=0){return mesh(g,new THREE.BoxGeometry(w,h,d),m,x,y,z)}
function cylinder(g,r,h,m,x,y,z,r2=r){return mesh(g,new THREE.CylinderGeometry(r,r2,h,16),m,x,y,z)}
function beam(g,a,b,r,m){const va=new THREE.Vector3(...a),vb=new THREE.Vector3(...b);const obj=cylinder(g,r,va.distanceTo(vb),m,...va.clone().add(vb).multiplyScalar(.5).toArray());obj.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),vb.sub(va).normalize());return obj}
export function createAMR({cargo=true}={}){
 const g=new THREE.Group();g.name='Relay_AMR_M1';const M=materials;
 box(g,1.12,.22,1.5,M.dark,0,.22,0);box(g,1.06,.27,1.42,M.ivory,0,.43,0);box(g,.88,.09,1.25,M.steel,0,.61,0);
 box(g,1.13,.065,1.53,M.rubber,0,.29,0);box(g,.72,.026,.92,M.dark,0,.67,0);
 for(const x of [-.57,.57])for(const z of [-.47,.47]){const w=cylinder(g,.16,.09,M.rubber,x,.17,z);w.rotation.z=Math.PI/2;const hub=cylinder(g,.07,.1,M.steel,x,.17,z);hub.rotation.z=Math.PI/2}
 box(g,.7,.07,.035,M.green,0,.43,-.73);box(g,.24,.08,.04,M.dark,0,.46,.73);
 cylinder(g,.12,.1,M.dark,0,.68,-.48);cylinder(g,.09,.025,M.green,0,.74,-.48);
 for(const x of [-.46,.46])box(g,.075,.045,.07,M.orange,x,.6,-.5);
 const payload=new THREE.Group();payload.name='payload';g.add(payload);
 box(payload,.74,.36,.82,M.ivory,0,.87,.12);box(payload,.79,.045,.87,M.steel,0,1.065,.12);
 for(const x of [-.38,.38])box(payload,.025,.1,.22,M.dark,x,.9,.12);
 box(payload,.35,.11,.01,M.dark,0,.88,-.3);payload.visible=cargo;
 return g;
}
export function createRack(){
 const g=new THREE.Group();g.name='Warehouse_rack_4x4';const M=materials;
 for(let j=0;j<5;j++)for(const x of [-1.15,1.15]){box(g,.12,7.1,.14,M.blue,x,3.55,j*2.5-5);box(g,.32,.16,.36,M.orange,x,.08,j*2.5-5)}
 for(let level=0;level<4;level++){const y=.65+level*1.85;for(const x of [-1.15,1.15])box(g,.1,.14,10.1,M.orange,x,y,0);for(let bay=0;bay<4;bay++){const z=-3.75+bay*2.5;box(g,2.25,.08,2.4,M.steel,0,y,z);for(let k=0;k<2;k++){box(g,.9,.12,1.9,M.pallet,-.57+k*1.14,y+.12,z);if((bay+level+k)%5!==0){box(g,.84,.95,1.7,M.cardboard,-.57+k*1.14,y+.65,z);box(g,.86,.035,1.72,M.pallet,-.57+k*1.14,y+.82,z)}}}}
 for(const x of [-1.15,1.15])for(let j=0;j<4;j++)beam(g,[x,.7,j*2.5-5],[x,6.9,j*2.5-2.5],.025,M.steel);
 return g;
}
export function createConveyor(){
 const g=new THREE.Group();g.name='Roller_conveyor';const M=materials;
 for(const x of [-.8,.8]){box(g,.09,.18,3.8,M.steel,x,.8,0);for(const z of [-1.5,1.5]){box(g,.1,.7,.1,M.dark,x,.35,z);box(g,.24,.07,.24,M.dark,x,.03,z)}}
 for(let i=0;i<20;i++){const r=cylinder(g,.06,1.48,M.steel,0,.83,-1.78+i*.187);r.rotation.z=Math.PI/2}
 box(g,.28,.35,.45,M.blue,.98,.62,.7);return g;
}
export function createRobotArm(){
 const g=new THREE.Group();g.name='Assembly_arm';const M=materials;
 box(g,1.15,.16,1.15,M.dark,0,.08,0);cylinder(g,.42,.4,M.ivory,0,.35,0);cylinder(g,.32,.3,M.dark,0,.65,0);
 beam(g,[0,.8,0],[.25,1.8,.15],.22,M.white);mesh(g,new THREE.SphereGeometry(.26,16,12),M.steel,.25,1.8,.15);
 beam(g,[.25,1.8,.15],[-.7,2.4,.2],.18,M.white);mesh(g,new THREE.SphereGeometry(.21,16,12),M.dark,-.7,2.4,.2);
 beam(g,[-.7,2.4,.2],[-1.25,1.65,.25],.12,M.ivory);cylinder(g,.15,.2,M.dark,-1.25,1.58,.25);
 for(const x of [-1.36,-1.14])box(g,.055,.26,.1,M.steel,x,1.4,.25);
 return g;
}
export function createWorkcell(){const g=new THREE.Group();g.name='Manufacturing_cell';const M=materials;const conveyor=createConveyor();conveyor.rotation.y=Math.PI/2;conveyor.position.x=-.8;g.add(conveyor);const arm=createRobotArm();arm.position.set(1.15,0,.95);arm.rotation.y=-.8;g.add(arm);box(g,.7,1.4,.65,M.ivory,2,.7,-1.35);box(g,.02,.4,.35,M.dark,1.64,1.1,-1.35);cylinder(g,.04,.55,M.dark,2,1.68,-1.35);cylinder(g,.065,.13,M.green,2,1.98,-1.35);return g}
export function createFactory(){
 const g=new THREE.Group();g.name='Factory_shell';const M=materials;const wall=mat('#9ca9b4',.3,.65);
 for(const side of [-1,1])box(g,.3,10,18.5,wall,15,5,side*11.75);
 box(g,.3,5.8,5,wall,15,7.1,0);box(g,31,10,.3,wall,0,5,21);
 for(let z=-20;z<=20;z+=4){if(z===0)continue;box(g,.36,10,.27,M.ivory,14.7,5,z);box(g,.8,.38,.8,M.dark,14.5,.19,z);for(let y=2;y<10;y+=2)box(g,.06,.045,4,M.steel,14.8,y,z)}
 for(let x=-14;x<=14;x+=4){box(g,.24,10,.36,M.ivory,x,5,20.7);box(g,3.4,1.7,.04,M.blue,x,7.8,20.5);box(g,3.45,.04,.08,M.steel,x,7.8,20.45)}
 for(let bay=0;bay<4;bay++){
  const rack=createRack();
  rack.position.set(-13,0,-14.4+bay*9.3);
  rack.scale.set(1,bay%2===0?.76:.88,.78);
  g.add(rack);
 }
 // Expansion joints and protected service cabinets belong to the building, outside the aisle.
 const seam=mat('#586977',.05,.92);
 for(let z=-18;z<22;z+=6)box(g,34,.006,.018,seam,0,.003,z);
 for(const x of [-9,0,9])box(g,.018,.006,42,seam,x,.003,0);
 for(const z of [-16,-12,-8]){
  box(g,.85,2.5,2.65,M.ivory,14.28,1.25,z);
  box(g,.055,2.24,.034,M.dark,13.84,1.25,z);
  box(g,.11,.37,.065,M.dark,13.77,1.24,z+.17);
  for(let j=0;j<4;j++)box(g,.035,.045,.75,M.steel,13.84,.39+j*.105,z-.61);
 }

 for(let z=-19;z<=19;z+=2){box(g,.07,.025,.65,M.white,6.3,.026,z);box(g,.07,.025,.65,M.white,-6.3,.026,z)}
 
 box(g,2.5,3.4,.12,M.dark,10,1.7,20.45);box(g,2.2,3.1,.04,M.steel,10,1.55,20.35);
 for(let z=-16;z<=16;z+=8){box(g,.15,9,.15,M.steel,13.6,4.5,z);box(g,4,.06,.35,M.light,11.5,8.9,z)}
 return g;
}
export function mergeStatic(root){root.updateMatrixWorld(true);const groups=new Map();root.traverse(o=>{if(!o.isMesh||Array.isArray(o.material))return;const list=groups.get(o.material)||[];list.push(o.geometry.clone().applyMatrix4(o.matrixWorld));groups.set(o.material,list)});const merged=new THREE.Group();merged.name=root.name;for(const [material,geometries] of groups){const geometry=mergeGeometries(geometries);if(geometry){const m=new THREE.Mesh(geometry,material);m.castShadow=true;m.receiveShadow=true;merged.add(m)}geometries.forEach(g=>g.dispose())}return merged}

// A flanged drive shaft on an open carrier, before carton packing at S2.
export function createInboundPart(){
 const carrier=new THREE.Group();
 box(carrier,.62,.055,.73,materials.blue,0,-.18,0);
 for(const z of [-.2,.2]){
  box(carrier,.34,.1,.09,materials.dark,0,-.11,z);
  cylinder(carrier,.19,.075,materials.ivory,0,.04,z).rotation.x=Math.PI/2;
 }
 cylinder(carrier,.105,.68,materials.steel,0,.04,0).rotation.x=Math.PI/2;
 return carrier;
}
export function createCargo(){
 const g=new THREE.Group();g.name='tracked_package';
 box(g,.74,.4,.8,mat('#c99b5e',.05,.75),0,0,0);
 box(g,.76,.035,.82,mat('#e0bd88',.05,.7),0,.2,0);
 box(g,.09,.405,.805,mat('#e5d7b4',.05,.9),0,0,0);
 box(g,.2,.1,.012,materials.white,.2,.03,-.407);
 return g;
}
export function createDynamicArm(){
 const root=new THREE.Group();root.name='Articulated_transfer_arm';const M=materials;
 box(root,.9,.18,.9,M.dark,0,.09,0);cylinder(root,.33,.55,M.ivory,0,.45,0);
 const shoulder=mesh(root,new THREE.SphereGeometry(.23,16,12),M.dark,0,.9,0);
 const upper=cylinder(root,.16,1,M.white,0,0,0),forearm=cylinder(root,.13,1,M.ivory,0,0,0);
 const elbow=mesh(root,new THREE.SphereGeometry(.2,16,12),M.steel),wrist=mesh(root,new THREE.SphereGeometry(.13,12,10),M.dark);
 const gripper=new THREE.Group();root.add(gripper);box(gripper,.35,.1,.2,M.dark);
 const fingers=[-.16,.16].map(x=>box(gripper,.035,.18,.13,M.steel,x,-.12,0));
 const a=new THREE.Vector3(0,.9,0),up=new THREE.Vector3(0,1,0),L1=1.65,L2=1.45;
 function segment(obj,from,to){const delta=to.clone().sub(from);obj.position.copy(from).add(to).multiplyScalar(.5);obj.scale.set(1,delta.length(),1);obj.quaternion.setFromUnitVectors(up,delta.normalize())}
 root.userData.setTarget=(target,grip=true)=>{const p=new THREE.Vector3(target.x-root.position.x,target.y,target.z-root.position.z);const delta=p.clone().sub(a);delta.clampLength(Math.abs(L1-L2)+.001,L1+L2-.001);p.copy(a).add(delta);const dx=p.x,dz=p.z,dy=p.y-a.y,rad=Math.hypot(dx,dz),dist=Math.min(L1+L2-.001,Math.max(.21,Math.hypot(rad,dy)));const beta=Math.atan2(dy,rad),alpha=Math.acos(Math.max(-1,Math.min(1,(L1*L1+dist*dist-L2*L2)/(2*L1*dist))));const r=L1*Math.cos(beta+alpha);const e=new THREE.Vector3(rad?dx/rad*r:0,a.y+L1*Math.sin(beta+alpha),rad?dz/rad*r:0);segment(upper,a,e);segment(forearm,e,p);elbow.position.copy(e);wrist.position.copy(p);gripper.position.copy(p);fingers[0].position.x=grip?-.15:-.23;fingers[1].position.x=grip?.15:.23;};
 return root;
}
// Station-local X runs away from the aisle. The dock and pinch points remain open.
function stationBay(station){
 const bay=new THREE.Group();
 bay.name=station.id+'_bay';
 bay.position.set(station.table.x,0,station.table.z);
 bay.rotation.y=Math.atan2(-station.outward[1],station.outward[0]);
 const M=materials;
 const index=Number(station.id.slice(1));
 const accent=mat(['#398981','#5879ac','#b1783d'][index-1],.22,.63);
 const deck=mat('#475663',.18,.78);
 box(bay,3.7,.036,5.6,deck,.32,.018,0);
 for(const z of [-2.75,2.75])box(bay,3.65,.012,.065,accent,.32,.044,z);
 box(bay,.075,.012,5.5,accent,2.1,.044,0);
 if(index===1){
  // Replenishment rollers run directly into the parts table.
  for(const z of [-1.03,1.03])box(bay,1.15,.25,.12,accent,1.67,.98,z);
  for(let i=0;i<8;i++){
   cylinder(bay,.065,1.95,M.ivory,1.23+i*.13,1.035,0).rotation.x=Math.PI/2;
  }
  for(const z of [-1.05,1.05])box(bay,.12,1.86,.12,M.blue,1.94,.93,z);
  box(bay,.25,.19,2.24,accent,1.94,1.89,0);
  box(bay,.15,.06,.4,M.light,1.94,1.77,0);
 }else if(index===2){
  // Open packing gantry, with a rear film roll and a guarded drive cabinet.
  for(const z of [-1.22,1.22]){
   box(bay,.32,2.24,.24,M.ivory,1.27,1.12,z);
   box(bay,.35,.48,.27,accent,1.27,.28,z);
  }
  box(bay,.53,.34,2.69,accent,1.27,2.3,0);
  box(bay,.28,.035,1.95,M.light,1.27,2.11,0);
  cylinder(bay,.34,1.23,M.ivory,1.66,1.46,0).rotation.x=Math.PI/2;
  cylinder(bay,.11,1.62,M.dark,1.66,1.46,0).rotation.x=Math.PI/2;
  box(bay,.68,.99,.58,M.blue,1.55,.55,1.75);
  for(let i=0;i<5;i++)box(bay,.015,.035,.39,M.steel,1.2,.55+i*.078,1.75);
 }else{
  // Recessed dispatch door at the outside wall, behind the forklift apron.
  box(bay,.17,.38,5.3,M.blue,5.42,4.05,0);
  for(let i=0;i<3;i++)box(bay,.12,.15,4.6,M.steel,5.29,3.55+i*.16,0);
  for(const z of [-2.49,2.49]){
   box(bay,.28,3.99,.19,accent,5.15,1.995,z);
   cylinder(bay,.13,.92,M.orange,4.7,.46,z);
   cylinder(bay,.135,.17,M.dark,4.7,.65,z);
  }
  box(bay,.36,.37,5.1,M.ivory,5.16,4.11,0);
  box(bay,.05,.1,1.18,M.light,4.96,4.1,0);
  for(let i=0;i<8;i++)box(bay,.39,.014,.16,accent,3.73,.015,-2.12+i*.58);
 }
 return bay;
}
export function createStationEquipment(station){
 const root=new THREE.Group(),M=materials;root.name=`${station.id}_processing_cell`;
 const {table,arm,dock,outward}=station;
 root.add(stationBay(station));
 // Table and inspection enclosure line up with the exact service coordinates in the JSON.
 if(station.id!=='S3')box(root,station.outward[0]?2.4:2.8,.15,station.outward[0]?2.8:2.4,M.steel,table.x,1.02,table.z);
 if(station.id!=='S3')for(const dx of [-.65,.65])for(const dz of [-.65,.65])box(root,.09,.95,.09,M.dark,table.x+dx,.475,table.z+dz);
 const side={x:-outward[1],z:outward[0]};
 box(root,.6,1.6,.6,M.ivory,arm.x+side.x*1.3,.8,arm.z+side.z*1.3);
 box(root,.42,.28,.04,M.dark,arm.x+side.x*1.3,1.25,arm.z+side.z*1.3-.32);
 for(const k of [-1,1]){
  const marking=box(root,.05,.025,1.7,M.white,dock.x+k*side.x*.69,.026,dock.z+k*side.z*.69);
  marking.rotation.y=Math.atan2(outward[0],outward[1]);
 }
 const stopBar=box(root,1.4,.025,.06,M.orange,dock.x+.8*outward[0],.026,dock.z+.8*outward[1]);
 stopBar.rotation.y=Math.atan2(outward[0],outward[1]);
 const lampMat=new THREE.MeshStandardMaterial({color:'#4b6572',emissive:'#4b6572',emissiveIntensity:.2});
 const lamp=cylinder(root,.07,.18,lampMat,arm.x+side.x*1.3,1.9,arm.z+side.z*1.3);lamp.name='status-lamp';
 root.userData.lamp=lamp;
 return root;
}

// A shared workcell uses its supply shelf for pickups and its roller bed for deliveries.
export function createDockFixture(kind) {
 const group = new THREE.Group();
 const pickup = kind === 'pickup';
 group.name = pickup ? 'Supply_shelf' : 'Receiving_rollers';
 const accent = new THREE.MeshStandardMaterial({
  color: pickup ? '#3bd6c1' : '#ffad45', metalness: .32, roughness: .42
 });
 for (const x of [-.68,.68]) {
  box(group,.09,1,.09,materials.dark,x,.5,0);
  box(group,.09,.13,1.45,accent,x,1.02,0);
 }
 if (pickup) {
  for (const y of [.42,1.02,1.63]) box(group,1.42,.08,1.4,materials.steel,0,y,0);
  for (const x of [-.68,.68]) box(group,.09,1.75,.09,accent,x,.88,-.64);
  box(group,1.45,.19,.09,accent,0,1.73,-.64);
 } else {
  for (let i=0;i<9;i++) {
   const roller=cylinder(group,.06,1.3,materials.ivory,0,1.04,-.61+i*.15);
   roller.rotation.z=Math.PI/2;
  }
  for (const x of [-.68,.68]) box(group,.12,.65,.12,accent,x,1.3,-.64);
 }
 return group;
}

export function createLoadIndicator(kind) {
 const group=new THREE.Group();
 const pickup=kind==='pickup';
 const light=new THREE.MeshBasicMaterial({color:pickup?'#40efce':'#ffc259',toneMapped:false});
 // Two low guides expose the empty deck; upright corner restraints frame the carried box.
 for (const x of [-.46,.46]) {
  if (pickup) box(group,.075,.07,1.04,light,x,.67,0);
  else for (const z of [-.46,.46]) box(group,.09,.43,.09,light,x,.85,z);
 }
 return group;
}

export function createPickupConveyor() {
 const root = new THREE.Group();
 root.name = 'Extendable_pickup_belt';
 const belt = new THREE.Group();
 root.add(belt);
 box(belt,.86,.08,1,materials.dark,0,-.04,.5);
 for (const x of [-.46,.46]) {
  box(belt,.06,.12,1,materials.green,x,-.04,.5);
 }
 const cleats = Array.from({length:12}, () =>
  box(belt,.8,.013,.012,materials.steel,0,.005,0)
 );
 root.userData.align = (source,dock,phase) => {
  const dx=dock.x-source.x, dz=dock.z-source.z;
  const horizontal=Math.hypot(dx,dz);
  const drop=.91-source.y;
  const length=Math.hypot(horizontal,drop);
  // Extend before the carton moves and retract once it reaches the vehicle.
  const extension=Math.max(0,Math.min(1,phase/.1,(1-phase)/.1));
  root.position.set(source.x,source.y-.2,source.z);
  root.rotation.y=Math.atan2(dx,dz);
  belt.rotation.x=-Math.atan2(drop,horizontal);
  belt.scale.z=.65+(length-.65)*extension;
  const t=Math.max(0,Math.min(1,(phase-.1)/.8));
  const travel=t*t*(3-2*t);
  cleats.forEach((cleat,index)=>{cleat.position.z=(index/12+travel)%1});
 };
 return root;
}

export function createForklift() {
 const vehicle = new THREE.Group();
 vehicle.name = 'Outbound_forklift';
 const {orange, dark, rubber, steel} = materials;
 box(vehicle,1.15,.38,1.9,dark,0,.42,0);
 box(vehicle,1.22,.52,.87,orange,0,.78,.55);
 box(vehicle,1.13,.18,1.16,orange,0,.67,-.32);
 box(vehicle,.55,.13,.53,rubber,0,.84,.14);
 box(vehicle,.55,.46,.11,rubber,0,1.08,.39);
 for(const x of [-.55,.55]){
  for(const z of [-.64,.63]){
   const wheel=cylinder(vehicle,.33,.19,rubber,x,.33,z);
   wheel.rotation.z=Math.PI/2;
   const hub=cylinder(vehicle,.15,.205,steel,x,.33,z);
   hub.rotation.z=Math.PI/2;
   box(vehicle,.055,1.16,.055,dark,x,1.43,z);
  }
 }
 box(vehicle,1.23,.1,1.51,orange,0,2.04,0);
 for(const x of [-.39,.39]){
  box(vehicle,.09,2.24,.12,dark,x,1.24,-1);
  box(vehicle,.13,.07,1.12,steel,x,.15,-1.54);
 }
 box(vehicle,.93,.19,.13,steel,0,.47,-1);
 return vehicle;
}

export function createOutboundBay(station) {
 const bay = new THREE.Group();
 bay.name = 'Outbound_staging';
 // The vehicle faces the pallet, parallel to the right wall, outside the AGV lane.
 bay.position.set(station.table.x,0,station.table.z+2.05);
 const forklift=createForklift();
 forklift.position.z=2.12;
 bay.add(forklift);
 for(const x of [-.55,0,.55]) box(bay,.15,.2,1.12,materials.pallet,x,.1,0);
 for(let i=0;i<6;i++) box(bay,1.4,.07,.16,materials.cardboard,0,.235,-.47+i*.19);
 for(const x of [-1.05,1.05]) box(bay,.045,.018,4.7,materials.orange,x,.012,1.3);
 return bay;
}

export function createDispatchTruck(){
 const truck=new THREE.Group(),M=materials;
 truck.name='Dispatch_flatbed';
 box(truck,4.65,.25,1.76,M.dark,1.13,.62,0);
 box(truck,3.55,.16,2.64,M.steel,.65,1.035,0);
 for(const side of [-1,1]){
  box(truck,3.54,.09,.045,M.orange,.65,.95,side*1.32);
  for(const x of [-.48,2.88]){
   cylinder(truck,.44,.24,M.rubber,x,.44,side*.94).rotation.x=Math.PI/2;
   cylinder(truck,.23,.25,M.steel,x,.44,side*.95).rotation.x=Math.PI/2;
  }
 }
 box(truck,1.3,1.12,1.98,M.ivory,3.09,1.28,0);
 box(truck,1.05,.72,1.88,M.blue,3.12,2.08,0);
 box(truck,1.17,.11,2.01,M.ivory,3.12,2.48,0);
 for(const z of [-.74,.74])box(truck,.04,.14,.28,M.light,3.75,1.23,z);
 return truck;
}
