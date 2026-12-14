import {metricNames} from './fleetPolicy.js';
import React,{useEffect,useRef} from 'react';

const labels=metricNames;
const pitchX=78,pitchY=62;

export default function PolicyTree({nodes,current,select,adopted}){
 const viewport=useRef(null);
 const points=[];
 let leaves=0;
 function place(node,depth){
  const children=nodes.filter(n=>n.parent===node.id);
  const rows=children.map(child=>place(child,depth+1));
  const row=rows.length?(rows[0]+rows.at(-1))/2:leaves++;
  points[node.id]={x:29+depth*pitchX,y:24+row*pitchY};
  return row;
 }
 place(nodes[0],0);
 useEffect(()=>{
  viewport.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({block:'nearest',inline:'nearest'});
 },[current]);
 return <section className="policy-history"><h3>정책 트리</h3>
 <div ref={viewport} className="tree-scroll"><div className="tree-layout" style={{width:Math.max(...points.map(p=>p.x))+31,height:leaves*pitchY}}>
 <svg aria-hidden="true" width="100%" height="100%">{nodes.slice(1).map(n=>{
  const a=points[n.parent],b=points[n.id],mid=(a.x+b.x)/2;
  return <path key={n.id} d={`M ${a.x} ${a.y} C ${mid} ${a.y}, ${mid} ${b.y}, ${b.x} ${b.y}`}/>;
 })}</svg>
 {nodes.map(n=>{
  const point=points[n.id],summary=n.metrics.map((v,i)=>labels[i]+' '+(v==null?'—':v.toFixed(1))).join(', ');
  return <button key={n.id} aria-pressed={current===n.id} aria-label={n.title+' 정책, '+summary} title={n.title+' · '+summary} onClick={()=>select(n.id)} style={{left:point.x,top:point.y}}>
  <span className="policy-tile">{n.metrics.map((value,i)=>{
   const base=nodes[0].metrics[i],gain=(value-base)*(i===0?1:-1);
   return <i key={i} data-trend={value==null||base==null||Math.abs(gain)<0.05?'same':gain>0?'up':'down'}/>;
  })}</span><b>{n.title}{n.id===adopted?' ✓':''}</b></button>;
 })}</div></div>
 <small>완료 운반 · 공차거리 / 작업시간 편차 · 저전력 운행</small>
 <small><i className="gain"/> 개선　<i className="loss"/> 악화　<i/> 유사 · 원본 대비</small>
 </section>;
}
