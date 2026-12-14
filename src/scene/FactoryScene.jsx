import React,{useEffect,useRef,useState} from 'react';
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RGBELoader} from 'three/addons/loaders/RGBELoader.js';
import {Line2} from 'three/addons/lines/Line2.js';
import {LineGeometry} from 'three/addons/lines/LineGeometry.js';
import {LineMaterial} from 'three/addons/lines/LineMaterial.js';
import {createFactory,createAMR,mergeStatic,createInboundPart,createCargo,createDynamicArm,createStationEquipment,createDockFixture,createLoadIndicator,createPickupConveyor,createDispatchTruck} from './assets.js';
import {LOOP,STATIONS,remainingRoute,samplePose} from '../simulation.js';
import {robotColor,position} from '../spatial.js';
import {packagePose,transferAt,transferPose,stationPackagePoint,truckAt} from '../workflow.js';
export const toWorld=p=>new THREE.Vector3(p.worldX??(p.y-263)/28,.08,p.worldZ??(p.x-465)/22);
function label(text,color='#d2deea'){const c=document.createElement('canvas');c.width=512;c.height=96;const ctx=c.getContext('2d');ctx.font='600 25px sans-serif';ctx.strokeStyle='#132134';ctx.lineWidth=5;ctx.strokeText(text,12,51);ctx.fillStyle=color;ctx.fillText(text,12,51);const texture=new THREE.CanvasTexture(c);texture.colorSpace=THREE.SRGBColorSpace;const s=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,transparent:true,depthTest:false,toneMapped:false}));s.scale.set(4.5,.84,1);return s}
function siteLabel(title,border='#afc3d3'){
 const canvas=document.createElement('canvas');
 const ctx=canvas.getContext('2d');
 const font='bold 42px sans-serif';
 ctx.font=font;
 canvas.width=Math.ceil(ctx.measureText(title).width)+48;
 canvas.height=78;
 ctx.fillStyle='#12202e';
 ctx.beginPath();
 ctx.roundRect(1,1,canvas.width-2,76,15);
 ctx.fill();
 ctx.strokeStyle=border;
 ctx.lineWidth=2;
 ctx.stroke();
 ctx.font=font;
 ctx.textBaseline='middle';
 ctx.fillStyle='#ffffff';
 ctx.fillText(title,24,40);
 const map=new THREE.CanvasTexture(canvas);
 map.colorSpace=THREE.SRGBColorSpace;
 const tag=new THREE.Sprite(new THREE.SpriteMaterial({map,transparent:true,depthTest:false,depthWrite:false,sizeAttenuation:false,toneMapped:false}));
 tag.userData.aspect=canvas.width/canvas.height;
 tag.renderOrder=20;
 return tag;
}
function clear(group){while(group.children.length){const c=group.children[0];group.remove(c);c.traverse(o=>{o.geometry?.dispose();if(o.material){const ms=Array.isArray(o.material)?o.material:[o.material];ms.forEach(m=>{m.map?.dispose();m.dispose()})}})}}
export default function FactoryScene(props){const host=useRef(null),bubble=useRef(null),api=useRef(null),latest=useRef(props);latest.current=props;const [error,setError]=useState(false);
 useEffect(()=>{
  const container=host.current;let renderer;try{renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'})}catch{setError(true);return}
  renderer.setPixelRatio(props.preview?Math.min(3,Math.max(2,devicePixelRatio)):Math.min(devicePixelRatio,1.8));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;container.appendChild(renderer.domElement);
  const scene=new THREE.Scene();scene.background=new THREE.Color('#1b2734');scene.fog=new THREE.Fog('#263744',48,105);let disposed=false,environmentTarget=null;const pmrem=new THREE.PMREMGenerator(renderer);new RGBELoader().load('/assets/machine_shop_02_1k.hdr',hdr=>{if(disposed){hdr.dispose();return}environmentTarget=pmrem.fromEquirectangular(hdr);scene.environment=environmentTarget.texture;scene.environmentIntensity=.65;hdr.dispose()},undefined,()=>{});
  const camera=new THREE.PerspectiveCamera(43,1,.1,180);camera.position.set(25,29,-34);const controls=new OrbitControls(camera,renderer.domElement);controls.target.set(0,0,1);controls.enableDamping=true;controls.maxPolarAngle=Math.PI*.465;controls.minDistance=6;controls.maxDistance=70;
  scene.add(new THREE.HemisphereLight('#c6d9f0','#3d4851',1.7));const sun=new THREE.DirectionalLight('#d4e3f2',2.6);sun.position.set(-4,25,-3);sun.castShadow=true;sun.shadow.mapSize.setScalar(2048);Object.assign(sun.shadow.camera,{left:-24,right:24,top:27,bottom:-27,near:1,far:70});sun.shadow.normalBias=.055;scene.add(sun);const fill=new THREE.DirectionalLight('#7ca3d4',1.4);fill.position.set(14,12,16);scene.add(fill);
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(36,44),new THREE.MeshStandardMaterial({color:'#727f8c',metalness:.35,roughness:.47}));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);scene.add(mergeStatic(createFactory()));
  const robotGroup=new THREE.Group(),spatial=new THREE.Group(),plan=new THREE.Group(),dynamic=new THREE.Group();scene.add(robotGroup,spatial,plan,dynamic);
  const heat=new THREE.Group();scene.add(heat);
  const models=new Map(),packages=new Map(),cells=[];let width=1,height=1;
  const thickLine=(points,color,linewidth=3,opacity=1,dashed=false)=>{if(points.length<2)return null;const geo=new LineGeometry();geo.setPositions(points.flatMap(p=>[p.x,p.y,p.z]));const m=new LineMaterial({color,linewidth,transparent:opacity<1,opacity,depthWrite:false,depthTest:true,toneMapped:false,dashed,dashSize:.35,gapSize:.2});m.resolution.set(width,height);const line=new Line2(geo,m);line.computeLineDistances();line.renderOrder=6;return line};
  // Paint the actual navigation graph once, including dock and parking spurs.
  const trackPaint=new THREE.MeshBasicMaterial({color:'#272a2d',toneMapped:false});
  const painted=new Set();
  for(const [from,to] of props.run.layout.edges){
   const key=[Math.min(from,to),Math.max(from,to)].join('-');
   if(painted.has(key))continue;
   painted.add(key);
   const a=props.run.layout.nodes[from],b=props.run.layout.nodes[to];
   const dx=b.x-a.x,dz=b.z-a.z;
   const stripe=new THREE.Mesh(new THREE.PlaneGeometry(.16,Math.hypot(dx,dz)),trackPaint);
   stripe.rotation.order='YXZ';
   stripe.rotation.set(-Math.PI/2,Math.atan2(dx,dz),0);
   stripe.position.set((a.x+b.x)/2,.016,(a.z+b.z)/2);
   stripe.receiveShadow=true;
   scene.add(stripe);
  }
  // Each charging pad is centred on its robot's simulated home node.
  const padMaterial=new THREE.MeshStandardMaterial({color:'#42535e',roughness:.86});
  const contactMaterial=new THREE.MeshStandardMaterial({color:'#ac9671',metalness:.45});
  const parks=new THREE.Group(),padTags=[];
  for(const r of props.run.frames[0].robots){
   const home=props.run.layout.nodes[r.home];
   const tag=siteLabel('Charging '+r.id,'#81cba4');
   tag.position.set(home.x-1.2,1.25,home.z);
   scene.add(tag);padTags.push(tag);
   const pad=new THREE.Mesh(new THREE.BoxGeometry(1.72,.024,1.45),padMaterial);
   pad.position.set(home.x,.014,home.z);
   parks.add(pad);
   for(const side of [-1,1]){
    const contact=new THREE.Mesh(new THREE.BoxGeometry(.64,.014,.075),contactMaterial);
    contact.position.set(home.x,.033,home.z+side*.59);
    parks.add(contact);
   }
  }
  scene.add(mergeStatic(parks));
  const stations=props.run.layout.stations;
  const dispatch=stations[2];
  const truck=mergeStatic(createDispatchTruck());
  scene.add(truck);
  const deliveries=props.run.events.filter(e=>e.type==='handoff_started'&&e.station===2);
  for(const s of stations){const equipment=createStationEquipment(s);scene.add(equipment);const fixtures={};
   for(const kind of s.id==='S3'?[]:['pickup','delivery']){
    if((s.id==='S1'&&kind==='delivery')||(s.id==='S3'&&kind==='pickup'))continue;
    const fixture=createDockFixture(kind),side=kind==='pickup'?-1:1;
    fixture.position.set(s.table.x-s.outward[1]*side*2.15,0,s.table.z+s.outward[0]*side*2.15);
    fixture.rotation.y=Math.atan2(-s.outward[1],s.outward[0]);
    scene.add(fixture);fixtures[kind]=fixture;
   }
   const conveyor=s.id==='S3'?null:createPickupConveyor();
   if(conveyor)scene.add(conveyor);
   const arm=s.id==='S1'?null:createDynamicArm();
   if(arm){arm.position.set(s.arm.x,0,s.arm.z);scene.add(arm)}
   const tag=siteLabel(s.id+'  '+({S1:'Inbound',S2:'Packing',S3:'Shipping'}[s.id]??s.name));tag.position.set(s.table.x,3.4,s.table.z);scene.add(tag);cells.push({arm,conveyor,equipment,fixtures,tag,lastState:null,status:null});}
  for(const r of props.run.frames[0].robots){const m=createAMR({cargo:false});m.userData.robotId=r.id;const tag=label(r.id,robotColor(r.id));tag.position.set(0,1.65,0);tag.scale.set(2.1,.4,1);m.add(tag);robotGroup.add(m);const guides=createLoadIndicator('pickup'),restraints=createLoadIndicator('delivery');
   const halo=new THREE.Mesh(new THREE.RingGeometry(1.23,1.34,48),new THREE.MeshBasicMaterial({color:'#ffba70',side:THREE.DoubleSide,toneMapped:false}));
   halo.rotation.x=-Math.PI/2;halo.position.y=.12;halo.visible=false;
   m.add(guides,restraints,halo);models.set(r.id,{model:m,tag,guides,restraints,halo});}
  const dotStep=.55, dotCount=9;
  const dotTransform=new THREE.Object3D();
  dotTransform.rotation.x=-Math.PI/2;
  for(const [id,model] of models){
   const color=robotColor(id);
   // A narrow dark rim keeps each robot color legible on the pale concrete.
   const disc=new THREE.CircleGeometry(.16,24);
   const rim=new THREE.RingGeometry(.16,.185,24);
   const dotPositions=[disc,rim].flatMap(shape=>Array.from(shape.toNonIndexed().attributes.position.array));
   const dotGeometry=new THREE.BufferGeometry();
   dotGeometry.setAttribute('position',new THREE.Float32BufferAttribute(dotPositions,3));
   dotGeometry.addGroup(0,disc.index.count,0);
   dotGeometry.addGroup(disc.index.count,rim.index.count,1);
   disc.dispose();rim.dispose();
   const fill=new THREE.MeshBasicMaterial({color,toneMapped:false});
   const outline=new THREE.MeshBasicMaterial({color:'#233241',toneMapped:false});
   model.dots=new THREE.InstancedMesh(dotGeometry,[fill,outline],dotCount);
   model.dots.frustumCulled=false;
   const head=new THREE.BufferGeometry();
   head.setAttribute('position',new THREE.Float32BufferAttribute([
    0,0,0, -.27,0,-.46, .27,0,-.46
   ],3));
   model.routeArrow=new THREE.Mesh(head,new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide,toneMapped:false}));
   model.routeArrow.visible=false;
   spatial.add(model.dots,model.routeArrow);
  }
  const resize=()=>{width=container.clientWidth;height=container.clientHeight;if(!width||!height)return;renderer.setSize(width,height);camera.aspect=width/height;camera.updateProjectionMatrix();scene.traverse(o=>{if(o.material?.isLineMaterial)o.material.resolution.set(width,height)})};const observer=new ResizeObserver(resize);observer.observe(container);resize();
  api.current={reset(mode){
   controls.enabled=mode!=='firstPerson';
   camera.fov=controls.enabled?43:80;
   camera.updateProjectionMatrix();
   if(!controls.enabled)return;
   // Consume residual orbit damping before applying a reproducible preset.
   controls.enableDamping=false;
   controls.update();
   if(mode==='top'){
    const span=Math.max(32,58/camera.aspect);
    const altitude=span/(2*Math.tan(THREE.MathUtils.degToRad(camera.fov/2)));
    controls.target.set(0,0,0);
    // Looking down from +X places inbound (-Z) on the right and racks (-X) above.
    camera.position.set(.015,altitude,0);
   }else{
    controls.target.set(0,0,1);
    camera.position.set(25,29,-34);
   }
   controls.update();
   controls.enableDamping=true;
  }};
  const ray=new THREE.Raycaster(),pointer=new THREE.Vector2();let down;const onDown=e=>{down=[e.clientX,e.clientY]},onUp=e=>{if(!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>5)return;const b=container.getBoundingClientRect();pointer.set((e.clientX-b.left)/b.width*2-1,-(e.clientY-b.top)/b.height*2+1);ray.setFromCamera(pointer,camera);const robots=ray.intersectObjects(robotGroup.children,true);if(robots.length){let o=robots[0].object;while(o&&!o.userData.robotId)o=o.parent;if(o){latest.current.onSelect(o.userData.robotId);return}}if(!heat.visible)return;const hit=ray.intersectObjects(heat.children,true).find(h=>h.object.userData.node!==undefined);if(hit)latest.current.onCell(hit.object.userData.node)};
  renderer.domElement.addEventListener('pointerdown',onDown);renderer.domElement.addEventListener('pointerup',onUp);
  let lastPreviewTime=-1,lastAnalysis=null,lastSpatialKey='',lastPlan='',lastFocus=null,raf;
  function animate(){const {run,time,selected,distances,layers,analysis,focusNode,follow,view}=latest.current;if(run!==props.run)return;
   if(props.preview&&lastPreviewTime===time){raf=requestAnimationFrame(animate);return}
   lastPreviewTime=time;
   const frame=run.frames[Math.min(run.frames.length-1,Math.floor(time))];
   for(const r of frame.robots){const {model,tag,guides,restraints,halo}=models.get(r.id),p=samplePose(run,r.id,time);const transfer=transferAt(run,r.id,time);
    const carrying=transfer?transferPose(run,transfer,time).owner==='robot':r.state==='loaded';
    const conflict=latest.current.conflict;
    halo.visible=r.id===conflict?.from||r.id===conflict?.to;
    restraints.visible=carrying;guides.visible=!carrying&&(r.state==='pickup'||r.state==='loading'||Boolean(transfer));
    const visible=view!=='firstPerson'||r.id!==selected;
    model.visible=visible;
    model.position.set(p.x,0,p.z);model.rotation.y=p.heading;tag.visible=layers.labels||halo.visible;}
   // The truck waits during handoff. Its replacement is docked by the next transfer.
   const {loads,offset}=truckAt(deliveries,time);
   truck.position.set(dispatch.table.x+offset,0,dispatch.table.z);
   const visible=new Set();
   for(const pkg of frame.packages||[]){const p=packagePose(run,pkg,time);
    const load=loads.find(event=>event.jobId===pkg.id);
    if(load){
     Object.assign(p,stationPackagePoint(2,load.slot,stations));p.x+=offset;p.heading=0;p.owner='truck';
    }else if(pkg.state==='complete')continue;if(p.owner==='station'&&pkg.slot>5&&!p.transfer)continue;visible.add(pkg.id);let obj=packages.get(pkg.id);if(!obj){obj=new THREE.Group();obj.userData.part=createInboundPart();obj.userData.carton=createCargo();obj.add(obj.userData.part,obj.userData.carton);packages.set(pkg.id,obj);scene.add(obj)}obj.userData.part.visible=!pkg.packed;obj.userData.carton.visible=pkg.packed;obj.visible=true;obj.position.set(p.x,p.y,p.z);obj.rotation.y=p.heading||0;}
   for(const [id,obj]of packages)if(!visible.has(id))obj.visible=false;
   const padHeight=2*Math.tan(THREE.MathUtils.degToRad(camera.fov/2))*21/Math.max(1,height);
   for(const tag of padTags){
    tag.visible=layers.labels;
    tag.scale.set(padHeight*tag.userData.aspect,padHeight,1);
   }
   for(let i=0;i<cells.length;i++){const cell=cells[i],s=stations[i],state=frame.stations[i];cell.tag.visible=layers.labels;
    const labelHeight=2*Math.tan(THREE.MathUtils.degToRad(camera.fov/2))*28/Math.max(1,height);
    cell.tag.scale.set(labelHeight*cell.tag.userData.aspect,labelHeight,1);
    cell.tag.center.y=view==='top'?0.02:.5;const transfer=run.events.find(e=>e.station===i&&['pickup_started','handoff_started'].includes(e.type)&&time>=e.t&&time<e.t+e.duration);let target={x:s.table.x,y:2.2,z:s.table.z};let grip=false;
    const pickup=transfer?.type==='pickup_started';
    if(cell.conveyor){
     const source=stationPackagePoint(i,pickup?transfer.slot:0,stations);
     cell.conveyor.userData.align(source,s.dock,pickup?(time-transfer.t)/transfer.duration:0);
    }
    if(transfer&&!pickup){const p=transferPose(run,transfer,time);target=p.tool;grip=p.owner==='gripper';}
    if(cell.arm)cell.arm.userData.setTarget(target,grip);
    const active=state.state==='processing',offline=state.state==='offline';const lamp=cell.equipment.userData.lamp;lamp.material.color.set(offline?'#df9956':active?'#4bffc1':'#567388');lamp.material.emissive.copy(lamp.material.color);lamp.material.emissiveIntensity=active?1.5:.3;
    const text=transfer?(transfer.type==='pickup_started'?'BELT LOAD':'ARM UNLOAD'):active?'PACKING':i===stations.length-1?`Loading · ${loads.length}/4`:offline?'PAUSED':`READY  ·  ${state.queue} queued`;
    if(cell.lastState!==text){if(cell.status){scene.remove(cell.status);cell.status.material.map.dispose();cell.status.material.dispose()}cell.status=label(text,active?'#71efbc':transfer?'#ffce8a':'#a0b5ca');cell.status.position.set(s.table.x,2.9,s.table.z);cell.status.scale.set(3.8,.7,1);scene.add(cell.status);cell.lastState=text}cell.status.visible=layers.labels;cell.status.center.y=view==='top'?1.04:.5;
   }
   const routeKey=layers.relative?'hidden':`${selected}-${Math.floor(time*10)}`;
   if(lastSpatialKey!==routeKey){
    lastSpatialKey=routeKey;
    for(const r of frame.robots){
     const {dots,routeArrow}=models.get(r.id);
     routeArrow.visible=false;
     dots.count=0;
     if(layers.relative||!r.path.length)continue;
     const pose=samplePose(run,r.id,time);
     let x=pose.x,z=pose.z,nextDot=.95,travelled=0;
     for(const node of remainingRoute(run,r.id,time)){
      const goal=run.layout.nodes[node],dx=goal.x-x,dz=goal.z-z,length=Math.hypot(dx,dz);
      while(nextDot<=length&&dots.count<dotCount){
       dotTransform.position.set(x+dx*nextDot/length,.18,z+dz*nextDot/length);
       dotTransform.scale.setScalar((r.id===selected?1.35:1)*(1-.015*dots.count));
       dotTransform.updateMatrix();
       dots.setMatrixAt(dots.count++,dotTransform.matrix);
       nextDot+=dotStep;
      }
      if(length>0){
       const reach=Math.min(length,.95+dotCount*dotStep-travelled);
       routeArrow.position.set(x+dx*reach/length,.19,z+dz*reach/length);
       routeArrow.rotation.y=Math.atan2(dx,dz);
       travelled+=reach;
       if(reach<length||travelled>=.95+dotCount*dotStep)break;
      }
      nextDot-=length;x=goal.x;z=goal.z;
     }
     routeArrow.visible=travelled>=.95;
     routeArrow.scale.setScalar(r.id===selected?1.18:1);
     // Leave clearance behind the arrowhead when the destination shortens the preview.
     if(dots.count&&travelled-(.95+(dots.count-1)*dotStep)<.52)dots.count--;
     dots.instanceMatrix.needsUpdate=true;
    }
   }
   heat.visible=layers.congestion;
   if(layers.congestion&&lastAnalysis!==analysis){
     lastAnalysis=analysis;clear(heat);
     for(const c of analysis.cells){
      if(!c.wait)continue;
      const amount=c.wait/analysis.maxWait;
      const color=new THREE.Color('#ffc45b').lerp(new THREE.Color('#e83e34'),amount);
      const p=toWorld(LOOP[c.node]),radius=.32+1.16*Math.sqrt(amount);
      const disk=new THREE.Mesh(new THREE.CircleGeometry(radius,48),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.48+.32*amount,depthWrite:false,toneMapped:false}));
      disk.rotation.x=-Math.PI/2;disk.position.set(p.x,.15,p.z);disk.userData.node=c.node;heat.add(disk);
      const rank=analysis.hotspots.indexOf(c);
      if(rank<0)continue;
      const rim=new THREE.Mesh(new THREE.RingGeometry(radius,radius+.075,48),new THREE.MeshBasicMaterial({color:'#fff0c7',toneMapped:false}));
      rim.rotation.copy(disk.rotation);rim.position.copy(disk.position);rim.userData.node=c.node;heat.add(rim);
      const tag=label(`#${rank+1} · ${c.wait.toFixed(1)}s`,'#fff5dd');
      tag.position.set(p.x,1.15,p.z);tag.scale.set(5,.94,1);tag.userData.node=c.node;heat.add(tag);
     }
    }
   const pose=samplePose(run,selected,time);
   const planKey=layers.relative?Math.floor(time*10):'off';
   if(planKey!==lastPlan){
    lastPlan=planKey;
    clear(plan);
    const closest=distances.reduce((best,p)=>!best||p.distance<best.distance?p:best,null);
    for(const pair of distances){
     const a=new THREE.Vector3(pair.a.worldX,1.1,pair.a.worldZ);
     const b=new THREE.Vector3(pair.b.worldX,1.1,pair.b.worldZ);
     const highlighted=pair===closest;
     const strokeWidth=highlighted?2.5:1.6;
     const casing=thickLine([a,b],'#15202b',strokeWidth+.9,1,true);
     const stroke=thickLine([a,b],pair.color,strokeWidth,1,true);
     casing.renderOrder=highlighted?10:8;
     stroke.renderOrder=casing.renderOrder+1;
     plan.add(casing,stroke);
     if(highlighted){
      const tag=label(`${pair.a.id} ↔ ${pair.b.id}  ${pair.distance.toFixed(1)} m`,pair.color);
      tag.position.copy(a).lerp(b,.5);tag.position.y=2;
      plan.add(tag);
     }
    }
   }
   if(focusNode===null)lastFocus=null;if(focusNode!==null&&focusNode!==undefined&&focusNode!==lastFocus){lastFocus=focusNode;const p=toWorld(LOOP[focusNode]);controls.target.copy(p);camera.position.copy(p).add(new THREE.Vector3(12,20,-17))}
   if(view==='firstPerson'&&pose){
    // The front of the AGV points along its local negative Z axis.
    const forwardX=-Math.sin(pose.heading),forwardZ=-Math.cos(pose.heading);
    camera.position.set(pose.x+.22*forwardX,1.48,pose.z+.22*forwardZ);
    camera.lookAt(camera.position.x+forwardX,camera.position.y-.15,camera.position.z+forwardZ);
   }else{
    if(follow&&pose){const p=new THREE.Vector3(pose.x,0,pose.z),delta=p.sub(controls.target).multiplyScalar(.04);camera.position.add(delta);controls.target.add(delta)}controls.update();}
   renderer.render(scene,camera);
   const labels=bubble.current?.children;
   if(labels?.length){
    const origin=container.getBoundingClientRect();
    const occupied=[];
    for(const panel of container.parentElement.querySelectorAll('.view-controls,.map-options[open] .map-option-list,.distance-table,.selected-overlay.inspector')){
     const rect=panel.getBoundingClientRect();
     if(rect.width&&rect.height)occupied.push({x:rect.left-origin.left,y:rect.top-origin.top,w:rect.width,h:rect.height});
    }
    for(const el of labels){
     const id=el.dataset.robot,model=models.get(id)?.model;
     const onboard=view==='firstPerson'&&id===selected;
     const anchor=model?.position.clone().add(new THREE.Vector3(0,1.15,0)).project(camera);
     el.hidden=!anchor||(!onboard&&[anchor.x,anchor.y,anchor.z].some(v=>Math.abs(v)>1));
     if(el.hidden)continue;
     const ax=onboard?width/2:(anchor.x+1)*width/2;
     const ay=onboard?22:(1-anchor.y)*height/2;
     const w=el.offsetWidth,h=el.offsetHeight;
     const preferredX=ax-w/2,preferredY=onboard?ay:ay-h-18;
     const xs=[preferredX],ys=[preferredY,ay+12];
     for(const box of occupied){
      xs.push(box.x-w-6,box.x+box.w+6);
      ys.push(box.y-h-6,box.y+box.h+6);
     }
     let best,score=Infinity;
     for(const left of xs)for(const top of ys){
      const x=THREE.MathUtils.clamp(left,6,Math.max(6,width-w-6));
      const y=THREE.MathUtils.clamp(top,6,Math.max(6,height-h-6));
      const overlap=occupied.reduce((sum,r)=>sum+Math.max(0,Math.min(x+w+3,r.x+r.w)-Math.max(x-3,r.x))*Math.max(0,Math.min(y+h+3,r.y+r.h)-Math.max(y-3,r.y)),0);
      const cost=overlap*1e6+(x-preferredX)**2+(y-preferredY)**2;
      if(cost<score){best={x,y,w,h};score=cost}
     }
     occupied.push(best);
     el.style.left=best.x+'px';el.style.top=best.y+'px';
     const lx=THREE.MathUtils.clamp(ax-best.x,0,w),ly=THREE.MathUtils.clamp(ay-best.y,0,h);
     const dx=ax-best.x-lx,dy=ay-best.y-ly;
     const line=el.firstElementChild;
     line.hidden=onboard;
     Object.assign(line.style,{left:lx+'px',top:ly+'px',width:Math.hypot(dx,dy)+'px',transform:'rotate('+Math.atan2(dy,dx)+'rad)'});
    }
   }
   raf=requestAnimationFrame(animate);
  }animate();
  return()=>{disposed=true;cancelAnimationFrame(raf);observer.disconnect();controls.dispose();renderer.domElement.removeEventListener('pointerdown',onDown);renderer.domElement.removeEventListener('pointerup',onUp);clear(spatial);clear(plan);scene.traverse(o=>{o.geometry?.dispose();if(o.material){const ms=Array.isArray(o.material)?o.material:[o.material];ms.forEach(m=>{m.map?.dispose();m.dispose()})}});environmentTarget?.dispose();pmrem.dispose();renderer.dispose();if(props.preview)renderer.forceContextLoss();renderer.domElement.remove();api.current=null};
 },[props.run]);
 useEffect(()=>{api.current?.reset(props.view)},[props.view,props.resetKey,props.run]);
 return <div className="scene-canvas" ref={host}><div className="intent-layer" ref={bubble}>{props.intents.map(({id,text})=><div key={id} data-robot={id} className="intent-bubble"><i aria-hidden="true"/><b>{id}</b> {text}</div>)}</div>{error&&<div className="webgl-error"><strong>Could not start the 3D scene.</strong><p>Enable WebGL hardware acceleration and reopen the page.</p></div>}</div>
}
