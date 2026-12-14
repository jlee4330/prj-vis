# Factory trajectory JSON — schema v3

`factory-run-042.json` is the exact dataset loaded by the React scene. It is deterministic, synthetic, and not calibrated against real industrial telemetry.

Regenerate: `npm run generate:data`.

- `units`: seconds, model meters, radians.
- `model`: speed/acceleration/turn-rate assumptions and the 7-second transfer duration.
- `layout.nodes`: graph node IDs and ground-plane `x,z` coordinates in model meters.
- `layout.stations`: actual dock, robot-arm base and processing-table coordinates. Robot destinations and scene equipment use these same locations.
- `layout.parking`: dedicated parking nodes, connected to the lane graph; no teleporting off-road.
- `trajectory.sampleInterval`: 0.1 seconds.
- `trajectory.columns`: `[x, z, heading, speed]`.
- `trajectory.tracks.R01[k]`: robot R01 at `k * 0.1` seconds. Ground-plane position, yaw in radians and measured speed in m/s.
- `frames[t]`: 1 Hz object/state snapshots, with robots, stations and packages.
- `frames[t].robots`: `pickup`, `loading`, `loaded`, `unloading`, `returning`, or `idle`; current job, destination, future node path, service start/end, waiting reason and incremental wait seconds.
- `frames[t].packages`: stable package ID (same as job ID), stage, state, assigned robot, station slot, processing start and completion time.
- `events`: release, pickup start, loaded, handoff start, unloaded, processing start/end, and injected equipment interruption.

A transfer event includes `robotId`, `jobId`, `station`, `slot`, `t` and `duration`. The renderer uses this interval for a belt slide at pickup and a gripper lift at delivery with exactly one visible representation of a package. The articulated arm follows the delivery path. A package remains on the station table during processing; it is carried by an AGV only while that AGV owns it.

The renderer samples the recorded poses at the exact playback time. It does not frame-dependently chase target positions. Rewinding or changing playback speed therefore preserves the same positions.

Trajectory lines represent observed motion. The white dashed line is the remaining route to the current destination, not an observed or learned future prediction.

Limitations: graph/node reservation is a simplified traffic model; rounded display sampling is not a calibrated rigid-body model. Stationary service intervals are intentional. Overflow warehouse stock is represented by the queue count, with at most six visible staging positions per station. A 3m proximity threshold is an analysis setting, not a safety guarantee.
