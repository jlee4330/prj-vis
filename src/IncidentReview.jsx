import React,{useEffect,useState} from 'react';

const types={machine:'S2 포장 중단',junction:'중앙 교차로 폐쇄'};
const policies={fifo:'오래된 주문 우선',nearest:'가까운 픽업 우선'};
const clock=t=>[Math.floor(t/60),t%60].map(v=>String(v).padStart(2,'0')).join(':');
const signed=n=>n>0?'+'+n:String(n);
function Export({rows}){
 function download(){
  const columns=['id','seed','type','seconds','policy','continuity','restart','actual','baseline','delta','waitDelta'];
  const csv=[columns,...rows.map(r=>columns.map(k=>r[k]??''))].map(row=>row.join(',')).join('\n');
  const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
  const link=document.createElement('a');link.href=url;link.download='incident-report.csv';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 return <button onClick={download}>현재 보고서 CSV ↓</button>;
}
function Curve({item}){
 const [cursor,setCursor]=useState(0);
 const points=item.series;
 const W=720,H=180,max=Math.max(item.actual,item.baseline,1);
 const first=points[0].t,last=points.at(-1).t;
 const x=t=>45+(t-first)/(last-first)*650,y=v=>150-v/max*125;
 const path=key=>points.map((p,i)=>(i?'H'+x(p.t)+'V':'M'+x(p.t)+' ')+y(p[key])).join(' ');
 const point=points[cursor]||points[0];
 return <div className="response-chart"><h3>S3 누적 배달량</h3><p>청록 실선은 사건 실행, 회색 점선은 같은 주문과 배차 정책의 정상 실행입니다.</p>
 <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="사건 발생 전후 정상 실행과 사건 실행의 누적 배달량">
 <rect x={x(item.start)} y="15" width={x(item.end)-x(item.start)} height="135" fill="#b8935330"/>
 {[0,Math.round(max/2),max].map(v=><g key={v}><line x1="45" x2="695" y1={y(v)} y2={y(v)} stroke="#354553"/><text x="8" y={y(v)+4}>{v}</text></g>)}
 <path d={path('baseline')} stroke="#b3bec9" strokeDasharray="5 4"/><path d={path('actual')} stroke="#6ae2c3"/>
 <line x1={x(point.t)} x2={x(point.t)} y1="15" y2="150" stroke="#fff8"/>
 {Array.from({length:4},(_,i)=>first+i*(last-first)/3).map(t=><text key={t} x={x(t)} y="172" textAnchor="middle">{clock(t)}</text>)}</svg>
 <input aria-label="배달량 비교 시점" type="range" min="0" max={points.length-1} value={cursor} onChange={e=>setCursor(+e.target.value)}/>
 <p>{clock(point.t)} · 사건 실행 {point.actual}건 / 정상 실행 {point.baseline}건 · 음영은 운영 중단 구간</p></div>;
}
function Metric({label,value}){return <div className="response-metric"><small>{label}</small><strong>{value}</strong></div>}
export default function IncidentReview({level,onLevel,onReplay}){
 const [rows,setRows]=useState([]),[error,setError]=useState(false),[id,setId]=useState('42-machine-160-fifo'),[type,setType]=useState('all'),[duration,setDuration]=useState('all');
 useEffect(()=>{fetch('/data/incidents.json').then(r=>{if(!r.ok)throw Error();return r.json()}).then(setRows).catch(()=>setError(true))},[]);
 if(!rows.length)return <div className="review">{error?'보고서 데이터를 불러올 수 없습니다.':'사건 기록 불러오는 중…'}</div>;
 const item=rows.find(r=>r.id===id)||rows[0];
 const filtered=rows.filter(r=>(type==='all'||r.type===type)&&(duration==='all'||r.seconds===+duration));
 const detail=r=>{setId(r.id);onLevel(2)};
 return <main className="review"><div className="review-head"><div><h1>{level===2?'사건 대응 분석':'반복 사건 보고서'}</h1><p>{level===2?'중단 중에도 배송이 이어졌는지, 해제 후 해당 공정이 언제 다시 움직였는지 확인합니다.':'같은 조건에서 두 배차 정책을 비교합니다. 각 점은 seed 하나의 10분 실행입니다.'}</p></div><Export rows={level===2?[item]:filtered}/></div>
 {level===2?<><label>분석할 사건 <select value={id} onChange={e=>setId(e.target.value)}>{rows.map(r=><option key={r.id} value={r.id}>{types[r.type]} · {r.seconds}초 · seed {r.seed} · {policies[r.policy]}</option>)}</select></label>
 <h2>{types[item.type]} <small>{clock(item.start)} – {clock(item.end)}</small></h2>
 <div className="response-grid"><Metric label="중단 중 배달 완료" value={item.continuity+'건'}/><Metric label={item.type==='machine'?'해제 → 첫 포장 진척':'해제 → 첫 교차로 진입'} value={item.restart===null?'관측 종료':item.restart+'초'}/><Metric label="10분 종료 시 정상 대비 배달량" value={signed(item.delta)+'건'}/></div>
 <p>{item.robots.length?item.robots.join(', ')+' 로봇이 중단 구간에 S3 배달을 완료했습니다.':'중단 구간에 완료된 S3 배달이 없습니다.'} 정상 실행 대비 전체 교통 대기는 {signed(item.waitDelta)} 로봇·초입니다.</p>
 <Curve key={id} item={item}/>{id==='42-machine-160-fifo'&&<button onClick={()=>onReplay(item.start)}>06:00 공장 장면에서 확인 →</button>}</>:<>
 <div className="review-filters"><label>사건 유형 <select value={type} onChange={e=>setType(e.target.value)}><option value="all">전체</option>{Object.entries(types).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label><label>중단 길이 <select value={duration} onChange={e=>setDuration(e.target.value)}><option value="all">전체</option><option value="80">80초</option><option value="160">160초</option></select></label><span>{filtered.length}개 사건 실행</span></div>
 <h2>정상 실행 대비 최종 배달량 차이 <small>단위 · 건</small></h2><p>0이면 10분 종료 시 누적 배달량이 같습니다. 점을 선택하면 해당 사건의 시간 그래프를 엽니다.</p>
 <div className="case-groups">{[...new Set(filtered.map(r=>[r.type,r.seconds,r.policy].join('/')))].map(key=>{const group=filtered.filter(r=>[r.type,r.seconds,r.policy].join('/')===key),r=group[0];const lo=Math.min(-1,...rows.map(a=>a.delta)),hi=Math.max(1,...rows.map(a=>a.delta));const left=v=>5+90*(v-lo)/(hi-lo);return <div className="case-row" key={key}><div>{types[r.type]} · {r.seconds}초<small>{policies[r.policy]}</small></div><div className="case-plot"><i style={{left:left(0)+'%'}}/>{group.map((a,i)=><button key={a.id} title={`seed ${a.seed} · ${signed(a.delta)}건 · 사건 열기`} aria-label={`seed ${a.seed}, ${signed(a.delta)}건, 사건 열기`} style={{left:left(a.delta)+'%',top:(4+i*6)+'px'}} onClick={()=>detail(a)}/>)}</div><div>평균 {signed(+(group.reduce((s,a)=>s+a.delta,0)/group.length).toFixed(1))}건</div></div>})}</div>
 <p>각 행은 5개 seed입니다. 두 정책은 실행 시작 시 정해지며, 사건 중 배차 정책을 전환하지 않습니다.</p></>}
 </main>
}
