import React,{useState} from 'react';
import {batteryColor} from './batteryLevel.js';
import {robotColor} from './spatial.js';
import {ChevronDown,Plus,Trash2,X} from 'lucide-react';
import {FactoryThumb,GalleryPlayback,PolicyProfiles} from './PolicyGallery.jsx';

const junctionNames={legacy:'Traffic signals',arrival:'First arrival',cargo:'Loaded robot'};
const priorities={fifo:'Oldest order',inbound:'S1 → S2',outbound:'S2 → S3'};
export default function PolicyEditor({config,nodes,active,onSelectPolicy,onMonitor,onDelete}){
 const [ids,setIds]=useState([]);
 const [query,setQuery]=useState('');
 const [group,setGroup]=useState('all');
 const [page,setPage]=useState(0);
 const matches=nodes.filter(n=>(group==='all'||(group==='saved'?n.id>0:Boolean(n.preset)))&&n.title.toLowerCase().includes(query.trim().toLowerCase())).reverse();
 const pages=Math.max(1,Math.ceil(matches.length/6)),currentPage=Math.min(page,pages-1);
 const visible=matches.slice(currentPage*6,currentPage*6+6);
 function remove(entry){
  if(!window.confirm('Delete “'+entry.title+'” and its saved run?'))return;
  const remaining=ids.filter(id=>id!==entry.id);
  setIds(remaining);
  onDelete(entry.id);
  if(remaining.length)onSelectPolicy(remaining.at(-1));
 }
 const selected=ids.map(id=>nodes.find(entry=>entry.id===id)).filter(Boolean);
 function selectPolicy(id){
  const next=ids.includes(id)?ids.filter(other=>other!==id):[...ids.slice(0,1),id];
  setIds(next);
  if(next.length)onSelectPolicy(next.at(-1));
 }
 return <main className="policy-gallery" aria-label="Policy history">
  <header className="compare-heading"><h2>Compare policies</h2><small>{selected.length} / 2</small></header>
  <div className="library-tools"><select aria-label="Policy collection" value={group} onChange={e=>{setGroup(e.target.value);setPage(0)}}><option value="all">All policies</option><option value="saved">My runs</option><option value="examples">Examples</option></select><input type="search" aria-label="Search policies by name" placeholder="Search policies" value={query} onChange={e=>{setQuery(e.target.value);setPage(0)}}/></div>
  <GalleryPlayback active={active} duration={config.duration}>
   <div className="policy-collection" aria-label="Saved policies">
    {visible.map(entry=><article key={entry.id}><button type="button"
     data-slot={ids.indexOf(entry.id)} aria-pressed={ids.includes(entry.id)} onClick={()=>selectPolicy(entry.id)}>
     {active&&<FactoryThumb entry={entry}/>}
     <span>{ids.includes(entry.id)&&<i className="compare-slot">{ids[0]===entry.id?'A':'B'}</i>}<b>{entry.title}</b></span>
    </button>{entry.id!==0&&!entry.preset&&<button className="delete-policy" type="button" title={'Delete '+entry.title} aria-label={'Delete '+entry.title} onClick={()=>remove(entry)}><Trash2 size={14}/></button>}</article>)}
   </div>
  </GalleryPlayback>
  {!matches.length&&<p>No matching policies.</p>}
  {pages>1&&<nav className="library-pages" aria-label="Policy pages"><button disabled={!currentPage} onClick={()=>setPage(currentPage-1)}>Previous</button><span>{currentPage+1} / {pages}</span><button disabled={currentPage+1>=pages} onClick={()=>setPage(currentPage+1)}>Next</button></nav>}
  <PolicyProfiles entries={nodes} selected={selected} onSelect={selectPolicy} onMonitor={onMonitor}/>
 </main>;
}

export function ParameterForm({policyName,setPolicyName,defaultName,phase,error,robots,statusText,entry,onRun,scope,setScope,draft,setDraft}){

 const local=draft.robotRules?.[scope]??{};
 const effective=scope?{...draft,...local}:draft;
 function edit(patch){
  if(!scope){setDraft({...draft,...patch});return}
  const next={...local,...patch};
  for(const k of Object.keys(next))if(next[k]===undefined)delete next[k];
  const robotRules={...draft.robotRules,[scope]:next};
  if(!Object.keys(next).length)delete robotRules[scope];
  setDraft({...draft,robotRules});
 }

 const excluded=draft.excludedRobots??[];
 const [fleetOpen,setFleetOpen]=useState(false);
 const controls=<> <fieldset><legend>{scope?scope+' dispatch rules':'Fleet dispatch rules'}</legend>
 <label>{scope?'Preferred leg':'Order priority'}<select value={scope?local.jobPriority??'inherit':draft.jobPriority} onChange={e=>edit({jobPriority:e.target.value==='inherit'?undefined:e.target.value})}>
 {scope&&<option value="inherit">Use fleet setting · {priorities[draft.jobPriority]}</option>}{Object.entries(priorities).map(([k,name])=><option key={k} value={k}>{name}</option>)}</select></label>
 {!scope&&<><label>Pickup traffic<select value={draft.avoidTraffic?'clear':'normal'} onChange={e=>edit({avoidTraffic:e.target.value==='clear'})}><option value="normal">Ignore occupancy</option><option value="clear">Prefer a clear approach</option></select></label>
 <label>Dispatch strategy<select value={draft.weight===null?'default':'weighted'} onChange={e=>edit({weight:e.target.value==='default'?null:50})}><option value="default">Default order</option><option value="weighted">Distance and workload</option></select></label>
 <label>Junction priority<select value={draft.junctionPriority} onChange={e=>edit({junctionPriority:e.target.value})}>{Object.entries(junctionNames).map(([v,text])=><option value={v} key={v}>{text}</option>)}</select></label>
 {draft.weight!==null&&<label>Dispatch weight <b>Distance {draft.weight}%</b><input type="range" value={draft.weight} onChange={e=>edit({weight:+e.target.value})}/><span className="weight-ends"><span>Least busy</span><span>Nearest</span></span></label>}</>}
 </fieldset>
 {scope&&<fieldset><legend>Charging</legend>
 <label>Return to charge <b>{effective.returnAt}%</b><input aria-label={(scope??'Fleet')+' Return to charge'} type="range" min="5" max={effective.resumeAt-1} value={effective.returnAt} onChange={e=>edit({returnAt:+e.target.value})}/></label>
 </fieldset>}
 </>;
 return <form className="variant-form scoped-rules policy-cards" onSubmit={e=>{e.preventDefault();if(!phase)onRun(draft)}}>
 <div className="simulation-inputs" inert={!!phase}><header><h2>Policy settings</h2></header>
 <label className="policy-name-input">Policy name<input type="text" value={policyName} placeholder={defaultName} onChange={e=>setPolicyName(e.target.value)}/></label>
 <section className="rule-card">
 <button type="button" className="fleet-rule-heading" aria-expanded={!scope&&fleetOpen} onClick={()=>{setFleetOpen(scope?true:!fleetOpen);setScope(null)}}>Fleet rules<ChevronDown size={15}/></button>
 {!scope&&fleetOpen&&<div className="rule-controls">{controls}</div>}
 </section>
 <div className="roster-tools"><strong>Active robots <small>{robots.length}/5</small></strong><button type="button" disabled={!excluded.length} title={excluded[0]&&'Add '+excluded[0]} onClick={()=>setDraft({...draft,excludedRobots:excluded.slice(1)})}><Plus size={14}/>Add robot</button></div>
 {robots.map(r=>{
  const override=draft.robotRules?.[r.id],rules={...draft,...override},open=scope===r.id;
  return <section className="rule-card" key={r.id} data-open={open}>
   <button type="button" className="rule-summary" aria-label={'Edit policy for '+r.id} aria-expanded={open} onClick={()=>{setFleetOpen(false);setScope(open?null:r.id)}}>
    <span className="rule-robot"><i style={{background:robotColor(r.id)}}/>{r.id}</span>
    <span className="rule-status">{r.charging?'Charging':statusText(r)}<img src="/assets/amr-preview.svg" alt=""/></span>
    <span className="rule-battery">Battery <b style={{color:batteryColor(r.battery)}}>{r.battery.toFixed(1)}%</b></span>
    <span className="battery-gauge"><span style={{width:r.battery+'%',background:batteryColor(r.battery)}}/></span>
    <span className="rule-values">{priorities[rules.jobPriority]} first · Charge at {rules.returnAt}%</span>
   </button>
   <button type="button" className="remove-robot" aria-label={'Remove '+r.id} title={'Remove '+r.id} onClick={()=>setDraft({...draft,excludedRobots:[...excluded,r.id].sort()})}><X size={15}/></button>
   {open&&<div className="rule-controls">{controls}</div>}
  </section>;
 })}
 </div>
 {entry.scenario&&<small>{entry.scenario.source==='local'?'Local':'AI'} seed {entry.scenario.seed}</small>}
 {error&&<p role="alert">{error}</p>}
 <button type="submit" disabled={!!phase} aria-live="polite">{phase||'Run simulation'}</button>
 </form>;
}
