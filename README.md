# Relay — Spatial Fleet Studio

React + Three.js AMR retrospective visualization with continuous trajectories and visible material handling.

```sh
npm install
npm run dev
```

Open **http://127.0.0.1:5180/**. Keep the server terminal running.

## Motion and material flow

The app loads `public/data/factory-run-042.json`, a reproducible synthetic dataset:

- 5 AGVs, 10 minutes, **6,001 samples per robot at 10 Hz**.
- Continuous position, heading and measured speed. Playback interpolates recorded samples directly, independent of frame rate or replay speed.
- Maximum nominal speed 1.2m/s, acceleration parameter 0.65m/s², slower corner approaches, node reservation and central intersection signals.
- Connected docking bays and individual parking nodes. AGVs drive to parking; no visual teleportation.
- **Pickup → box on AGV → transport → articulated arm handoff → box on processing table → processing → next pickup**.
- Stable package IDs and explicit 7-second load/unload events. At pickup a powered belt extends to the AGV and slides the carton onto its deck. At delivery the gripper lifts it onto the worktable. Processing begins only after unloading.
- Scene workcells are positioned at the same dock/arm/table coordinates exported in the JSON.

The page opens at 00:35, just before the first conveyor pickup. Play at **1×** to inspect it: J001 is picked up by R01 around 00:36, arrives at Machining around 01:02, and starts processing around 01:09. These times come from the generated seed-42 run.

## Data visualizations

- **Trajectory**: vivid per-robot colors, thick screen-space lines and dark outlines. Selected-only filtering. White dashed lines show the current planned route.
- **Revisits**: repeat node entries, excluding stationary samples.
- **Crossings**: different agents entering a location on different axes; not a collision claim.
- **Congestion**: accumulated robot-seconds of waiting, from logged `waitDelta` values.
- **Relative**: pair distance, approach/recession, and proximity intervals.

Analysis-window inputs link the spatial overlays and temporal views. Click graphs or proximity intervals to seek; click markers/ranked locations to focus the camera. Drag to orbit, wheel to zoom, right-drag to pan. 3D/Top views and a camera reset are provided.

## Generate and verify

```sh
npm run generate:data
npm test
npm run build
npm run assets
```

Schema: [`public/data/SCHEMA.md`](public/data/SCHEMA.md). Metadata: [`public/data/README.json`](public/data/README.json).

Tests cover deterministic generation, conservation/capacity, valid graph movement, spatial statistics, bounded 10 Hz displacements, repeatable interpolation, single package ownership, handoff continuity, and processing after handoff. The shipped JSON is checked against the generator.

`npm run benchmark` regenerates the multi-seed experiment set. Existing `public/benchmarks` files are the earlier experiment snapshots; the current interactive scene uses only `public/data/factory-run-042.json`.

## Assets and code

Models are original procedural assets in `src/scene/assets.js`. The scene includes AGVs, tracked cargo boxes, shelves, conveyors, articulated transfer arms and aligned processing stations. GLB snapshots plus the preview image are bundled in `public/assets/relay-factory-assets.zip`.

Environment lighting: Poly Haven **Machine Shop 02**, Sergej Majboroda, CC0. Source and attribution: `public/assets/ATTRIBUTION.txt`. The HDRI is stored locally; no runtime external API is required. Google Fonts fall back to local sans-serif when unavailable.

- `src/simulation.js`: continuous synthetic motion, task states and workflow events.
- `src/workflow.js`: deterministic package ownership and pick/lift/place poses.
- `src/scene/FactoryScene.jsx`: replay, articulated arms, processing, and spatial overlays.
- `src/spatial.js`: analytical statistics and pair distances.
- `src/SpatialTimeline.jsx`: linked temporal views.
- `scripts/generate-trajectory.js`: the JSON used by the app.

This is a **synthetic visualization benchmark**, not a validated digital twin. The traffic policy, handling times, geometry and motion limits are explicit modeling assumptions. Robot-arm motion is illustrative planar inverse kinematics, without calibrated joint limits or collision checking. Overflow warehouse stock is summarized rather than modeling every storage slot. Real deployment requires calibration and validation with actual equipment and operational logs.
