import {mkdirSync,writeFileSync} from 'node:fs';
import {simulate} from '../src/simulation.js';
mkdirSync('public/data',{recursive:true});
const run=simulate({seed:42});
writeFileSync('public/data/factory-run-042.json',JSON.stringify(run));
const metadata={schemaVersion:run.schemaVersion,kind:run.kind,units:run.units,config:run.config,model:run.model,layout:run.layout,trajectory:{...run.trajectory,tracks:undefined},metrics:run.metrics,eventCount:run.events.length,frameCount:run.frames.length,samplesPerRobot:run.trajectory.tracks.R01.length,notes:['Continuous 10 Hz poses; 1 Hz object/state snapshots.','Single ownership: station → conveyor → robot → gripper → station.','Synthetic timing and geometry, not calibrated physical telemetry.']};
writeFileSync('public/data/README.json',JSON.stringify(metadata,null,2));
console.log('Generated public/data/factory-run-042.json');console.log(metadata.metrics);console.log(run.frames.length,'snapshots,',metadata.samplesPerRobot,'10 Hz samples per robot,',run.events.length,'workflow events');
