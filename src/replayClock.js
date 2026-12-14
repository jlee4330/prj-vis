// Anchor the replay to the animation clock supplied by the browser.
export function startReplay({from,end,speed,onTime,onEnd},schedule=requestAnimationFrame,cancel=cancelAnimationFrame){
 let origin;
 let active=true;
 function update(timestamp){
  if(!active)return;
  origin??=timestamp;
  const elapsed=Math.max(0,timestamp-origin)/1000;
  const time=Math.min(end,from+elapsed*speed);
  onTime(time);
  if(time===end){onEnd();return}
  frame=schedule(update);
 }
 let frame=schedule(update);
 return ()=>{active=false;cancel(frame)};
}
