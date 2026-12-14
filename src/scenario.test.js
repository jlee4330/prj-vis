import test from 'node:test';
import assert from 'node:assert/strict';
import {createScenario} from '../server/scenario.js';
import {makeVersion,tunedRules} from './fleetPolicy.js';

test('generated scenario JSON reproduces the edited fleet replay',async()=>{
 const rules={...tunedRules,excludedRobots:['R02']};
 const scenario=await createScenario(rules,'test-only',async(url,options)=>{
  assert.deepEqual(JSON.parse(JSON.parse(options.body).input).rules,rules);
  return {ok:true,json:async()=>({status:'completed',output:[{content:[{type:'output_text',text:JSON.stringify({orderSeed:14500,condition:'junction',start:80,duration:50})}]}]})};
 });
 const version=makeVersion(JSON.parse(JSON.stringify(scenario)),2,1,rules,[]);
 assert.equal(version.run.config.seed,14500);
 assert.equal(version.run.frames[0].t,0);
 assert.equal(version.run.frames.length,601);
 assert.equal(version.run.events.find(e=>e.type==='incident').end,130);
 assert.ok(!version.run.trajectory.tracks.R02);
});
test('missing credentials stop generation before the API call',async()=>{
 await assert.rejects(createScenario(tunedRules,'',()=>assert.fail('unexpected external request')),/API key/);
});
