import test from 'node:test';
import assert from 'node:assert/strict';
import {simulate} from './simulation.js';
import {choose,prepareExperiment,executeExperiment,outcomes} from './policyExperiment.js';

test('a policy fork preserves its history and orders; FIFO reproduces the original',()=>{
 const original=simulate({seed:54});
 const scale=prepareExperiment(original.config);
 const at=35;
 const fifo=executeExperiment(original.config,at,0,scale);
 assert.deepEqual(fifo.run.events,original.events);
 assert.equal(fifo.divergence,null);
 const nearest=executeExperiment(original.config,at,1,scale);
 assert.deepEqual(nearest.run.frames.slice(0,at+1),original.frames.slice(0,at+1));
 assert.deepEqual(nearest.run.orders,original.orders);
 const first=scale.decisions.find(d=>d.t>at&&choose(d.options,1,scale).id!==d.options[0].id);
 assert.equal(nearest.divergence,first.t);
 assert(outcomes(nearest.run,at).every(Number.isFinite));
});
