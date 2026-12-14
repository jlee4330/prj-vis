import test from 'node:test';
import assert from 'node:assert/strict';
import {startReplay} from './replayClock.js';

test('replay advances from the selected time, respects pause and stops at ten minutes',()=>{
 let callback,ended=0;
 const times=[];
 const start=(from,speed)=>startReplay({from,end:600,speed,onTime:t=>times.push(t),onEnd:()=>ended++},fn=>{callback=fn;return 1},()=>{});
 const pause=start(35,1);
 callback(100);callback(1100);
 pause();callback(2100);
 assert.deepEqual(times,[35,36]);
 start(599,4);callback(3000);callback(3500);
 assert.equal(times.at(-1),600);
 assert.equal(ended,1);
 start(0,1);callback(9500);callback(9750);
 assert.deepEqual(times.slice(-2),[0,.25]);
});
