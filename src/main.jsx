import PolicyEditor,{ParameterForm} from './PolicyEditor.jsx';
import {evaluatePolicy,galleryExamples,makeVersion,originalRules} from './fleetPolicy.js';
import {startReplay} from './replayClock.js';
import TemporalInteraction from './TemporalInteraction.jsx';
import InteractionGraph from './InteractionGraph.jsx';
import React,{useEffect,useMemo,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {ArrowUpRight,Box,ChevronDown,ChevronRight,Crosshair,Focus,SlidersHorizontal,LocateFixed,Pause,Play,Radio,RotateCcw,Route,SkipBack,SkipForward,Workflow,X} from 'lucide-react';
import FactoryScene from './scene/FactoryScene';
import {samplePose,STATIONS} from './simulation';
import './style.css';
import {fleetDistances,analyze,robotColor} from './spatial.js';
import {batteryColor,RESUME_DISPATCH} from './batteryLevel.js';
import BatteryHistory from './BatteryHistory.jsx';
import RoleDistribution from './RoleDistribution.jsx';
const format=t=>`${String(Math.floor(t/60)).padStart(2,'0')}:${String(Math.floor(t%60)).padStart(2,'0')}`;
const stateText={loaded:'Transporting cargo',pickup:'Going to pickup',loading:'Loading from conveyor',unloading:'Unloading with arm',returning:'Returning to bay',idle:'Awaiting dispatch'};
const statusText=r=>r.waiting?(r.waitReason==='junction-signal'?'Waiting at signal':'Waiting for clearance'):stateText[r.state];
function intentMessage(robot,site,packed,resumeAt){
 const target=site?.id??'charger';
 if(robot.needsCharge){
  if(robot.charging)return `Charging ${Math.floor(robot.battery)}% → ${resumeAt}%`;
  const next=robot.job?'Charge after delivery':'Return to charge';
  return robot.waiting?`Aisle blocked · ${next}`:`${Math.floor(robot.battery)}% · ${next}`;
 }
 if(robot.waiting){
  if(robot.waitReason==='junction-signal')return `Wait for green → ${target}`;
  if(robot.waitReason==='junction-closure')return 'Wait for junction to reopen';
  return `Let robot pass → ${target}`;
 }
 const load=packed?'box':'parts';
 switch(robot.state){
  case 'pickup':return `Pick up ${load} at ${target}`;
  case 'loaded':return `Deliver ${load} to ${target}`;
  case 'loading':return `Load ${load} at ${target}`;
  case 'unloading':return `Unload at ${target}`;
  case 'returning':return 'Return to charger';
  default:return robot.charging?'Charge until assigned':'Wait for next job';
 }
}
function RobotInspector({onClose,robot,robots,cargo,destination,time,onSelect,follow,onFollow,showIntent,onIntent}){
 const transfer=['loading','unloading'].includes(robot.state);
 const task=robot.waiting?statusText(robot):robot.state==='loaded'
  ?(cargo?.packed?'Transporting a packed box':'Transporting inbound parts')
  :robot.charging?'Charging':statusText(robot);
 const place=destination?{S1:'S1 inbound dock',S2:'S2 packing cell',S3:'S3 shipping truck'}[destination.id]:robot.node===robot.home||robot.state==='returning'?'Assigned charging pad':'—';
 const color=robotColor(robot.id);
 return <section className="selected-overlay inspector" aria-label="Selected robot" style={{'--robot-color':color}}>
  <div className="inspector-head">
   <span className="inspector-swatch"/>
   <label className="robot-picker"><select aria-label="Select robot" value={robot.id} onChange={e=>onSelect(e.target.value)}>{robots.map(r=><option key={r.id}>{r.id}</option>)}</select><ChevronDown size={13}/></label>
   <div className="inspector-actions">
   <button type="button" className="robot-intent" aria-label={robot.id+' Intent'} aria-pressed={showIntent} onClick={onIntent}>Intent</button>
   <button type="button" className="inspector-follow" aria-pressed={follow} title={robot.id+' Follow'} onClick={onFollow}><LocateFixed size={14}/>{follow?'Following':'Follow'}</button>
   <button type="button" aria-label="Deselect robot" title="Deselect" onClick={onClose}><X size={15}/></button>
   </div>
  </div>
  <strong className="inspector-task">{task}</strong>
  <div className="inspector-readout">
   <div><small>{robot.state==='idle'&&robot.node===robot.home?'Location':'Destination'}</small><b>{place}</b></div>
   <div><small>{transfer?'Transfer remaining':'Speed'}</small><b>{transfer?Math.max(0,Math.ceil(robot.serviceEnd-time)):robot.speed.toFixed(1)} <em>{transfer?'s':'m/s'}</em></b></div>
  </div>
 </section>;
}
const storageKey='amr-policy-studio-v1';
function initialStudio(recording){
 const root=makeVersion(recording.config,0,null,originalRules,[]);

 const builtIns=[root,...galleryExamples.map(({id,title,rules})=>({
  ...makeVersion(recording.config,id,null,rules,[]),title,preset:true
 }))];
 let studio={nodes:builtIns,scenes:[],adopted:0};
 try{
  const saved=JSON.parse(localStorage.getItem(storageKey));
  if(saved?.seed===recording.config.seed&&saved.duration===recording.config.duration){
   const nodes=[...builtIns,...saved.versions.filter(v=>!v.preset).map(v=>({
    ...makeVersion({...recording.config,...v.scenario},v.id,null,v.rules,v.evidence),scenario:v.scenario,
    ...(typeof v.title==='string'&&v.title.trim()?{title:v.title}:{})
   }))];
   studio={nodes,adopted:nodes.some(n=>n.id===saved.adopted)?saved.adopted:0,scenes:saved.scenes,votes:saved.votes??{}};
  }
 }catch{}
 return studio;
}
function App({run:recording}){
 const [studio,setStudio]=useState(()=>initialStudio(recording));
 const {nodes,adopted,scenes}=studio;
 const [tab,setTab]=useState('monitor');
 const [example,setExample]=useState(null);
 const [replayId,setReplayId]=useState(adopted);
 const [monitorId,setMonitorId]=useState(adopted);
 const [policyName,setPolicyName]=useState('');
 const galleryOpened=useRef(false);
 const [phase,setPhase]=useState(''),[generationError,setGenerationError]=useState('');
 const pending=useRef(false);
 const [drafts,setDrafts]=useState({});
 const current=nodes.find(n=>n.id===replayId)??nodes[0];
 const nextId=Math.max(...nodes.map(n=>n.id))+1;
 const entry={...current,name:current.title};
 const baseRun=example?.run??current.run;
 const draft=drafts[entry.id]??entry.rules;
 const preview=useMemo(()=>{
  if(tab==='edit'&&draft!==entry.rules)return evaluatePolicy(baseRun.config,draft);
  return null;
 },[tab,baseRun,draft,entry.rules]);
 const run=preview?.run??baseRun;
 useEffect(()=>{
  const versions=nodes.filter(n=>n.id>0&&!n.preset).map(({id,title,rules,evidence,preset,scenario})=>({id,title,rules,evidence,preset,scenario}));
  try{localStorage.setItem(storageKey,JSON.stringify({versions,scenes,adopted,votes:studio.votes,seed:recording.config.seed,duration:recording.config.duration}))}
  catch{setToast('Unable to save policies in this browser.')}
 },[studio,recording]);

 const [conflict,setConflict]=useState(null);
 const [agentView,setAgentView]=useState('graph');
 const [time,setTime]=useState(0),[playing,setPlaying]=useState(false),[speed,setSpeed]=useState(4),[selected,setSelected]=useState(null),[layers,setLayers]=useState({congestion:false,relative:false,labels:true}),[view,setView]=useState('perspective'),[resetKey,setResetKey]=useState(0),[follow,setFollow]=useState(false),[toast,setToast]=useState('');
 const [focusNode,setFocusNode]=useState(null);
 const windowStart=0,windowEnd=run.frames.length-1;
 const analysis=useMemo(()=>analyze(run,windowStart,windowEnd,selected),[run,windowStart,windowEnd,selected]);
 const rawFrame=run.frames[Math.floor(time)];const frame={...rawFrame,robots:rawFrame.robots.map(r=>{const p=samplePose(run,r.id,time);return{...r,worldX:p.x,worldZ:p.z,speed:p.speed}})},robot=frame.robots.find(r=>r.id===selected);
 const distances=layers.relative?fleetDistances(frame.robots):[];
 const [intentIds,setIntentIds]=useState([]);
 const allIntents=frame.robots.length>0&&frame.robots.every(r=>intentIds.includes(r.id));
 const intents=frame.robots.filter(r=>intentIds.includes(r.id)).map(r=>({
  id:r.id,text:intentMessage(r,run.layout.stations.find(s=>s.node===r.target),frame.packages.find(p=>p.id===r.job)?.packed,run.config.robotRules?.[r.id]?.resumeAt??run.config.resumeAt??RESUME_DISPATCH)
 }));
 const destination=robot&&robot.target!==null?STATIONS.find(s=>s.node===robot.target):null;
 const playhead=useRef(time);
 useEffect(()=>{
  if(!playing)return;
  return startReplay({from:playhead.current,end:windowEnd,speed,onTime:seekTime,onEnd:()=>setPlaying(false)});
 },[playing,speed,windowEnd]);
 function seekTime(t){playhead.current=t;setTime(t)}
 function restart(){setConflict(null);seekTime(0);setPlaying(true)}
 function togglePlayback(){
  setConflict(null);
  if(!playing&&playhead.current>=windowEnd){restart();return}
  setPlaying(value=>!value);
 }

 useEffect(()=>{if(!toast)return;const id=setTimeout(()=>setToast(''),3000);return()=>clearTimeout(id)},[toast]);
 const cameraRobot=robot??frame.robots.find(r=>r.speed>0)??frame.robots[0];
 function enterFirstPerson(){
  if(!cameraRobot)return;
  setSelected(cameraRobot.id);
  setConflict(null);
  setFocusNode(null);
  setFollow(false);
  setView('firstPerson');
 }
 function followRobot(id){
  setConflict(null);
  setSelected(id);
  setFocusNode(null);
  setFollow(true);
 }
 function inspectConflict(event){
  jump(event.start);
  setConflict(event);
  setSelected(event.from);
  setFollow(false);
  setFocusNode(null);
  setAgentView('graph');
  if(view==='firstPerson')setView('top');
 }
 function toggle(key){setLayers(l=>({...l,[key]:!l[key]}))}
 function jump(t){setConflict(null);setPlaying(false);seekTime(Math.max(0,Math.min(windowEnd,t)))}
 function startMonitoring(id,preview=null,at=0){
  setMonitorId(id);setExample(preview);setReplayId(id);jump(at);if(preview&&at<preview.run.config.duration)setPlaying(true);setSelected(null);
  setFollow(false);setFocusNode(null);setView('perspective');setTab('monitor');
 }
 function deletePolicy(id){
  const target=nodes.find(n=>n.id===id);
  if(!target||id===0||target.preset)return;
  const fallback=id===adopted?0:adopted;
  if(replayId===id)startMonitoring(fallback);
  if(monitorId===id)setMonitorId(fallback);
  setTab('gallery');
  setDrafts(previous=>{const next={...previous};delete next[id];return next});
  setStudio(previous=>({...previous,adopted:fallback,nodes:previous.nodes.filter(n=>n.id!==id)}));
 }
 async function runSimulation(rules){
  if(pending.current)return;
  pending.current=true;setPhase('Generating scenario…');setGenerationError('');setPlaying(false);
  try{
   const response=await fetch('/api/scenario',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({rules})});
   if(!response.headers.get('content-type')?.includes('application/json')){
    throw Error('Scenario API returned HTTP '+response.status+' without JSON. Check that /api/scenario is deployed.');
   }
   const scenario=await response.json();
   if(!response.ok)throw Error(scenario.error??'Scenario generation failed.');
   setPhase('Computing trajectories…');
   await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
   const version=makeVersion({...recording.config,...scenario},nextId,null,rules,[]);
   version.scenario=scenario;
   if(policyName.trim())version.title=policyName.trim();
   setPolicyName('');
   setStudio(s=>({...s,nodes:[...s.nodes,version]}));
   setTab('edit');setExample(null);setReplayId(version.id);setConflict(null);setFocusNode(null);
   seekTime(0);setPlaying(true);
   setToast((scenario.source==='local'?'Local simulation':'AI scenario')+' · seed '+scenario.seed);
  }catch(error){setGenerationError(error.message)}
  finally{pending.current=false;setPhase('')}
 }
 return <div className="twin-app"><nav className="studio-tabs" aria-label="Workspace">
 <button disabled={!!phase} aria-pressed={tab==='monitor'} onClick={()=>{if(tab==='edit'&&replayId===monitorId&&!example){setPlaying(false);setTab('monitor')}else if(tab!=='monitor')startMonitoring(monitorId)}}>Monitoring</button>
 <button disabled={!!phase} aria-pressed={tab==='edit'} onClick={()=>{setPlaying(false);setTab('edit')}}>Policy editor</button>
 <button disabled={!!phase} aria-pressed={tab==='gallery'} onClick={()=>{galleryOpened.current=true;setPlaying(false);setTab('gallery')}}>Policy history</button>
 {tab==='monitor'&&<label className="monitor-policy-picker">Policy <select aria-label="Policy to monitor" value={replayId} onChange={e=>startMonitoring(Number(e.target.value))}>{nodes.map(n=><option key={n.id} value={n.id}>{n.title}</option>)}</select></label>}
 {tab!=='gallery'&&example&&<div><small>{example.name} · seed {run.config.seed}</small></div>}
 </nav><div hidden={tab!=='gallery'} className="editor-host">{(tab==='gallery'||galleryOpened.current)&&<PolicyEditor active={tab==='gallery'} nodes={nodes} config={recording.config} onSelectPolicy={setMonitorId} onMonitor={startMonitoring} onDelete={deletePolicy}/>}</div>
 {tab!=='gallery'&&<div className="workspace"><div className="replay-column"><section className="viewport" data-mode="trajectory"><FactoryScene conflict={conflict} run={run} time={time} selected={selected} onSelect={followRobot} layers={layers} view={view} resetKey={resetKey} follow={follow} analysis={analysis} distances={distances} intents={intents} focusNode={focusNode} onCell={setFocusNode}/>
 <div className="scene-vignette"/>
 <div className="scene-controls">
 <div className="view-controls" role="group" aria-label="Camera"><button aria-pressed={view==='perspective'} className={view==='perspective'?'active':''} onClick={()=>{setView('perspective');setFollow(false)}}>3D</button><button aria-pressed={view==='top'} className={view==='top'?'active':''} onClick={()=>{setView('top');setFollow(false);setFocusNode(null);setResetKey(k=>k+1)}}>Top</button><button disabled={!cameraRobot} className={view==='firstPerson'?'active':''} aria-pressed={view==='firstPerson'} title={cameraRobot?cameraRobot.id+' front camera':'No robots in this run'} onClick={enterFirstPerson}>First person</button><span/><button aria-label="Reset camera" title="Reset camera" onClick={()=>{setView('perspective');setResetKey(k=>k+1);setFollow(false)}}><RotateCcw size={14}/></button>
  <details className="map-options" onKeyDown={e=>{if(e.key==='Escape'){e.currentTarget.open=false;e.currentTarget.querySelector('summary').focus()}}} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))e.currentTarget.open=false}}>
   <summary title="Map layers" aria-label="Map layers"><SlidersHorizontal size={15}/></summary>
   <div className="map-option-list">
    <label><input type="checkbox" checked={layers.congestion} onChange={()=>{toggle('congestion');setFocusNode(null)}}/>Aisle congestion</label>
    <label><input type="checkbox" checked={layers.relative} onChange={()=>toggle('relative')}/>Robot separation</label>
    <label><input type="checkbox" checked={layers.labels} onChange={()=>toggle('labels')}/>Robot, station and charger labels</label>
   </div>
  </details></div>
  {layers.relative&&<div className="distance-table"><table aria-label="Robot separation, metres"><caption className="distance-scale">Near 0 m <i/> 20 m+ Far</caption><thead><tr><th>m</th>{frame.robots.slice(1).map(r=><th key={r.id}>{r.id}</th>)}</tr></thead><tbody>{frame.robots.slice(0,-1).map(a=><tr key={a.id}><th>{a.id}</th>{frame.robots.slice(1).map(b=>{const pair=distances.find(p=>p.a===a&&p.b===b);return <td key={b.id}>{pair?<span className="distance-reading"><i className="distance-chip" style={{background:pair.color}}/>{pair.distance.toFixed(1)}</span>:'—'}</td>})}</tr>)}</tbody></table></div>}

 </div>
 {robot&&<RobotInspector onClose={()=>{setSelected(null);setConflict(null);setFollow(false);setView('perspective');setFocusNode(null);setResetKey(k=>k+1)}} robot={robot} robots={frame.robots} cargo={frame.packages.find(p=>p.id===robot.job)} destination={destination} time={time} onSelect={followRobot} showIntent={intentIds.includes(selected)} onIntent={()=>setIntentIds(ids=>ids.includes(selected)?ids.filter(id=>id!==selected):[...ids,selected])} follow={follow} onFollow={()=>{if(view==='firstPerson')setView('perspective');setFollow(v=>!v)}}/>}
 <div className="scene-footer">{view==='firstPerson'&&<span>{selected} Front camera</span>}</div>
 </section><div className="playback replay-deck">{tab==='edit'&&<TemporalInteraction conflict={conflict} onConflict={inspectConflict} run={run} time={time} selected={selected} onSelect={followRobot} onJump={jump}/>}
 <div className="scrub-area"><div className="scrub-track"><div className="scrub-fill" style={{width:`${time/windowEnd*100}%`}}/><div className="scrub-marker" style={{left:`${time/windowEnd*100}%`}}/><input type="range" aria-label="Playback position" aria-valuetext={format(time)} min="0" max={windowEnd} step="1" value={time} onChange={e=>jump(+e.target.value)}/></div></div>
 <div className="transport"><div className="transport-left"><span className="replay-indicator"/>{playing?'PLAYING':'PAUSED'}<span className="current-time">{format(time)}</span></div><div className="transport-center"><button title="Back 10 seconds" onClick={()=>jump(time-10)}><SkipBack size={15}/></button><button className="play" title={playing?'Pause':'Play'} onClick={togglePlayback}>{playing?<Pause size={17}/>:<Play size={17}/>}</button><button title="Forward 10 seconds" onClick={()=>jump(time+10)}><SkipForward size={15}/></button></div><div className="transport-right"><select aria-label="Playback speed" value={speed} onChange={e=>setSpeed(+e.target.value)}>{[1,2,4,8,16].map(v=><option value={v} key={v}>{v}× speed</option>)}</select><button title="Replay from start" onClick={restart}><RotateCcw size={13}/></button></div></div></div>
 </div><aside className="fleet-sidebar">{tab==='edit'?<div className="author-panel"><ParameterForm policyName={policyName} setPolicyName={setPolicyName} defaultName={'P'+nextId} robots={frame.robots} statusText={statusText} entry={entry} scope={selected} setScope={id=>{if(id){followRobot(id);return}setSelected(null);setConflict(null);setFollow(false);if(view==='firstPerson')setView('perspective')}} draft={draft} setDraft={rules=>{
  if(rules.excludedRobots?.includes(selected)){setSelected(null);setFollow(false);if(view==='firstPerson')setView('perspective')}
  if((rules.excludedRobots??[]).join()!==(draft.excludedRobots??[]).join()){setConflict(null);setPlaying(false);setFocusNode(null)}
  setDrafts(previous=>({...previous,[entry.id]:rules}));
 }} phase={phase} error={generationError} onRun={runSimulation}/></div>:<><RoleDistribution run={run} time={time} selected={selected} onSelect={followRobot}/><nav className="agent-views" aria-label="Robot analysis view">{[['graph','Interactions'],['fleet','Robot status']].map(([id,label])=><button key={id} aria-pressed={agentView===id} onClick={()=>setAgentView(id)}>{label}</button>)}</nav>{agentView==='graph'?<InteractionGraph conflict={conflict} onConflict={inspectConflict} run={run} second={Math.floor(time)} selected={selected} onSelect={followRobot}/>:<><div className="fleet-heading"><div className="fleet-title"><h2>Robot status</h2><button aria-pressed={allIntents||(!intentIds.length?false:'mixed')} className="fleet-plan-toggle" title="Toggle intent for all robots" onClick={()=>setIntentIds(allIntents?[]:frame.robots.map(r=>r.id))}><i aria-hidden="true"/>Show all intents</button></div></div>
 <div className="robot-list"><BatteryHistory run={run} second={Math.floor(time)} selected={selected} onSelect={followRobot}/>{frame.robots.map((r,i)=>{const dest=STATIONS.find(s=>s.node===r.target);const distance=r.path.length;return <button key={r.id} className={`robot-card ${selected===r.id?'selected':''}`} onClick={()=>followRobot(r.id)}><div className="robot-card-main"><div><div className="robot-id"><span className={r.state==='idle'?'robot-dot idle':'robot-dot'} style={{background:robotColor(r.id)}}/>{r.id} <Radio size={10}/></div><p>{statusText(r)}</p></div><img src="/assets/amr-preview.svg" alt="AMR Transport robot"/></div><div className="robot-card-route"><span>{{loaded:'DELIVERY',pickup:'TO PICKUP',loading:'LOADING',unloading:'HANDOFF',returning:'RETURNING',idle:'STANDBY'}[r.state]}</span><b>{dest?.name||'Parking area'} <ArrowUpRight size={10}/></b></div><div className="battery-reading"><span>{r.charging?'Charging':'Battery'}</span><strong style={{color:batteryColor(r.battery)}}>{r.battery.toFixed(1)}%</strong></div><div className="battery-gauge" role="meter" aria-label={r.id+' Battery charge'} aria-valuemin={0} aria-valuemax={100} aria-valuenow={r.battery}><span style={{width:r.battery+'%',background:batteryColor(r.battery)}}/></div><div className="robot-card-foot"><span>{r.state==='idle'?'Ready for next task':['loading','unloading'].includes(r.state)?`${Math.max(0,Math.ceil(r.serviceEnd-time))}s transfer remaining`:`${r.speed.toFixed(1)} m/s · ${distance} segments`}</span><span>{selected===r.id?<><Crosshair size={9}/> Selected</>:'View path'}</span></div></button>})}</div>
 </>}</>}</aside></div>}
 {toast&&<div className="toast">{toast}</div>}</div>
}
function DatasetApp(){const [run,setRun]=useState(null),[error,setError]=useState(false);useEffect(()=>{const controller=new AbortController();fetch('/data/factory-run-042.json',{signal:controller.signal}).then(r=>{if(!r.ok)throw Error('Dataset unavailable');return r.json()}).then(data=>{if(data.schemaVersion!==3||!data.trajectory?.tracks)throw Error('Invalid trajectory schema');setRun(data)}).catch(e=>{if(e.name!=='AbortError')setError(true)});return()=>controller.abort()},[]);return run?<App run={run}/>:<div className="dataset-loading"><Workflow size={30}/><h1>{error?'Could not load the dataset.':'Loading factory trajectories'}</h1><p>{error?'Check that the server is running and refresh this page.':'10 Hz motion · package transfers · processing states'}</p>{error&&<button onClick={()=>window.location.reload()}>Reload</button>}</div>}
createRoot(document.getElementById('root')).render(<DatasetApp/>);
