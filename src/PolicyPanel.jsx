import React,{useMemo,useState} from 'react';
import PolicyTree from './PolicyTree.jsx';
import {outcomes,initialWeights,objectives,meanWeights,rankFleet} from './policyExperiment.js';
import {X} from 'lucide-react';

const clock=t=>new Date(t*1000).toISOString().slice(14,19);
const metrics=['S3 적재 · 개','픽업 공차거리 · m (추정)','평균 S2 인계 대기 · 초','종료 시 미완료 · 개'];
const formatWeights=weights=>weights.map(n=>Math.round(n*10)/10+'%').join(' / ');
function SceneFeedback({scene,saved,before,save}){
 const [weights,setWeights]=useState(saved??before);
 function adjust(index,value){
  const remainder=100-value,otherTotal=100-weights[index];
  const next=weights.map((n,i)=>i===index?value:otherTotal?remainder*n/otherTotal:remainder/3);
  const integers=next.map(Math.floor);
  const order=next.map((n,i)=>({i,frac:n-integers[i]})).filter(row=>row.i!==index).sort((a,b)=>b.frac-a.frac);
  const missing=100-integers.reduce((a,b)=>a+b,0);
  order.slice(0,missing).forEach(({i})=>integers[i]++);
  setWeights(integers);
 }
 const winner=rankFleet(scene.options,weights);
 return <>
  <table><thead><tr><th>후보</th><th>도착 추정 s</th><th>거리 m</th><th>점유 칸</th><th>작업 s</th></tr></thead><tbody>{scene.options.map(o=><tr key={o.id}><td>{o.id}</td><td>{o.eta.toFixed(1)}</td><td>{o.meters.toFixed(1)}</td><td>{o.occupied}</td><td>{Math.round(o.busy)}</td></tr>)}</tbody></table>
  {objectives.map((label,i)=><label key={label} style={{display:'block'}}>{label} · {Math.round(weights[i]*10)/10}%<input aria-label={label} type="range" min="0" max="100" value={weights[i]} onChange={e=>adjust(i,+e.target.value)}/></label>)}
  <p>같은 배차 장면 · 기록 {scene.options[0].id} → 조정안 {winner.id}</p>
  <button className="policy-jump" disabled={saved?.every((n,i)=>n===weights[i])} onClick={()=>save(weights)}>이 장면 의견 저장</button>
 </>;
}
export default function PolicyPanel({nodes,node,selectPolicy,base,scenes,index,review,feedback,save,apply,result,version,onVersion,onClose,onJump}){
 const scene=scenes[index];
 const stats=useMemo(()=>result?[outcomes(base,0),outcomes(result.run,0)]:null,[base,result]);
 return <aside className="fleet-sidebar policy-panel">
  <header><h2>배차 피드백</h2><button aria-label="닫기" onClick={onClose}><X size={17}/></button></header>
  <PolicyTree nodes={nodes} current={node.id} select={selectPolicy}/>
  <label htmlFor="dispatch-scene">기존 정책의 배차 장면</label>
  {scene?<><select id="dispatch-scene" value={index} onChange={e=>review(+e.target.value)}>{scenes.map((s,i)=><option key={i} value={i}>{clock(s.t)} · S{s.station+1} 픽업{feedback.some(f=>f.index===i)?' · 기록됨':''}</option>)}</select>
  <button className="policy-jump" onClick={()=>review(index)}>이 장면 보기</button>
  <SceneFeedback key={index} scene={scene} before={result?.weights??initialWeights} saved={feedback.find(f=>f.index===index)?.weights} save={save}/></>:<p>여러 로봇이 배차 가능한 장면이 없습니다.</p>}
  <h3>모은 의견 {feedback.length}건</h3>
  {feedback.length>0&&<p>목표별 평균 · {formatWeights(meanWeights(feedback))}</p>}
  <button className="run-policy" disabled={!feedback.length||result?.feedback===feedback} onClick={apply}>{node.title}에서 새 정책 실행</button>
  {result&&<><h3>전체 재생 비교 · 시드 {base.config.seed}</h3><p>적용한 의견 {result.count}건 · 목표 비중 {formatWeights(result.weights)}</p>
  <div className="policy-switch">{['original','updated'].map(v=><button key={v} aria-pressed={version===v} onClick={()=>onVersion(v)}>{v==='original'?'기존 정책':'갱신 정책'}</button>)}</div>
  <table><thead><tr><th>전체 실행 지표</th><th>기존</th><th>갱신</th></tr></thead><tbody>{metrics.map((m,i)=><tr key={m}><td>{m}</td>{stats.map((values,j)=><td key={j}>{values[i]?.toLocaleString('ko',{maximumFractionDigits:1})??'—'}</td>)}</tr>)}</tbody></table>
  {result.firstChange!==null?<button className="policy-jump" onClick={()=>{onVersion('updated');onJump(result.firstChange)}}>첫 배차 변화 · {clock(result.firstChange)}</button>:<p>전체 배차가 동일합니다.</p>}</>}
 </aside>;
}
