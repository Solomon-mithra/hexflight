# Hexflight · Starfall Gorge

## Race controls

[Open the self-contained simulation](../../index.html) in Chrome or another WebGL 2 browser. Select **Play** or press **Enter** or **Space** while Cassian cruises above the gorge. The camera pulls back and six rivals pass. Steering begins in seventh place as you reach the starting line. Press **P** to pause or resume. The root `index.html` contains the entire game.

| Input | Effect |
| --- | --- |
| Arrow keys or WASD | Steer, climb and dive |
| Space / Shift | Hold to boost / brake |
| X / E / Q | Attack a rival, break an obstacle or cast a ward |
| M | Mute or restore music, voices and sound effects |
| C or 1–4 | Cycle or select chase, close chase, side and portrait views |
| Drag, scroll, double-click | Orbit, zoom and reset the camera |
| I / T | Toggle the motion graph and frame rate / quarter speed |
| P or Esc | Pause or resume |
| H / F | Hide the interface / fullscreen |

On touch screens, drag the left stick, hold the double-chevron button to boost and tap spells to cast. The Hexflight logo sits at the upper left. The upper-right buttons control fullscreen and pause. The keyboard shortcuts for camera and motion inspection remain available. The motion panel shows three seconds of simulation time. It plots the steering input and the normalized coat and hair spring responses. A positive response to right steering sends the loose ends to the rider’s left. Press P to freeze a turn and drag to inspect the pose.

The frame rate updates every 1.5 seconds of active play. Hover over it for the longest frame in that interval. Pausing or hiding the tab resets the interval.

### Starfall Gorge

Race six computer-controlled broom riders. The strip at the top marks Cassian in gold and the six rivals in their coat colours. Each marker’s horizontal position shows distance from the start. Nearby dots overlap. Small vertical offsets reflect the riders’ lanes. The checkered flag marks 3.2 km along the gorge. At the finish the clock stops, the other riders leave and Cassian glides up to cruising height. Your last place and time appear above him. Choose **Restart** or press **Enter** or **Space** to start a fresh race from that spot. During a race, pause and choose **Restart** to return to the opening flight. Rivals aim for gates, choose routes around hazards, evade incoming magic and sometimes mistime a turn. They can hit one another or you. Each uses a lighter version of the same rider rig and a distinct face, hairstyle, embroidered coat and scarf. [See the six rivals](Rivals.jpg). A successful unblocked attack throws the target off balance and into the full catch and recovery animation.

Cruise at about 158 km/h and hold **Space** to reach about 281 km/h on level stretches. Clearing a glowing gate gives you one spell charge and a short speed burst. You can hold three charges. Full charges still let you get the speed boost. On straights, release the steering keys to hold your line. The gorge averages 39 m across, with four hairpins of 150° to 154°. Bank into them early or ease off boost. At high speed the broom carries wide if you let go.

- Watch for a twitch near the tree roots and a faint purple ring on the water. Dodge lightning and tornadoes sideways. Each hazard type strikes once on the left, once in the centre and once on the right in a separately shuffled order. Their columns reach above the towers.
- Cut away from a rolling boulder. Dive under a temporary stone crossing or fly high above it.
- A scrape slows the broom and knocks Cassian sideways. A hard hit throws him backwards with both hands loose. He catches the shaft with his right hand, left hand or both. He shifts his grip one hand at a time, hooks a knee and pulls himself back up. Boost returns as he regains the saddle.
- Hold **↑** or **W** to climb. Crossing 42 m triggers the dragon. Its fire forces a dive and a water skim even with climb held. The broom levels out automatically and control returns. A ward blocks an ordinary hit. It cannot prevent the dragon dive.
- Skim the water to see each boot draw a separate ripple. The water shader combines crossing waves, reflections and shallow-water colour. The wake narrows at speed. The implementation draws on [GPU Gems on waves and surface normals](https://developer.nvidia.com/gpugems/gpugems/part-i-natural-effects/chapter-1-effective-water-simulation-physical-models) and [Rabaud and Moisy on wake angles](https://www.fast.u-psud.fr/~moisy/wake/).
- Press **X** to fire at a nearby rival. The spell leads its target and can miss. A rival up to 120 m ahead can fire backwards. When the attacker's name appears, you have about a second to change height, steer away or use **Q**. At least 6.5 seconds separate attacks aimed at you.
- Press **E** to break the next hazard within 148 metres, or **Q** to block one hit within 3.3 seconds. Tap the same controls on screen. Casting consumes one charge. A failed attempt keeps it. Press **M** to toggle sound.

[Watch the right-hand, two-hand and left-hand catches at two-thirds speed](Impact-Replay.mp4) or [watch a recording of the earlier course with its original sound](Starfall-Gorge.mp4). To repeat the first fall, pause and choose **Restart**, hold **Space**, and leave the steering centred. Select **3** to watch in profile. Use **T** for quarter speed.

The gorge changes from sunset to an aurora and moonlight, then dawn. Each cycle covers 2.4 km of flight. Automatic centring runs during the title, race entrance and finish glide. Steering assist follows the bends during play. Bank left or right to choose your line and climb or dive to avoid hazards. Control hints stay faintly visible throughout the race.

[Moonrun](../../public/audio/gorge/moonrun.mp3), a 56-second original loop with celesta, flute and strings, starts on Play. It softens during spells, strong impacts and the glide after the race. Flybys follow each rival’s position. Wind changes with speed and bank, and spray rises near the water. The score and flight effects were made with Sound. The existing voices and spell effects remain in the mix.

### Dragon flyby

[Watch the attack and recovery](Dragon-Flight.mp4) or [inspect the fire breath](Dragon-Flight.jpg). The silent recording slows the close pass to quarter speed. To see the attack in the game, climb above 42 m. Move to the opposite side of the gorge before climbing to change the approach direction.

The [flight model](Red-Dragon.glb) adapts [Grab3D’s Red Dragon](https://grab3d.com/models/creatures/dragon/), released under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The original standing sculpt is in `source/red-dragon.glb`. The game version has a 25-bone rig, articulated jaws, individual teeth, a tongue and 2K textures. The wing joints, claws, neck and tail move in `flight/dragon.mjs`. The same pose guides the fire stream from the jaws to the rider. The GLB stores the rig. The game generates the motion at runtime.

### Rider motion

For a motion check, select **3** and hold **Space**. Watch the shoulders drop, the elbows bend and the boots trail back. Release Space to see Cassian settle. Select **2** and reverse direction during a turn. The head leads the shoulders, then the hips and broom follow. Select **4** to inspect how the loose curls lift and settle.

The flight viewer aligns the head, shoulders, hips, boots and broom in model space before applying the riding pose. The simulation advances in fixed 1/120 s steps. `flight/pose.mjs` binds the suit to the rider at load time. It solves each elbow from a moving shoulder and fixed grip. The neck compensates for bank so Cassian looks through turns. Separate damped springs drive the seat, torso, legs and hair. The broom shaft stays rigid. A vertex shader moves the curls.

[Watch the cape in close chase](Cape-Flight.mp4). To inspect it in flight, press **2** for close chase and **H** to hide the interface. The cape in `flight/cape.mjs` hangs from a narrow strip at the collar. The flight simulation combines forward, sideways and vertical speed with gusts in the gorge. It calculates how the air meets each fold as the broom turns, pitches and banks. The upper back responds first. The hem carries momentum through a change of direction. The scarf catches the same wind. The arrows in the recording show steering input and only appear in the video. Constraints limit stretching, shearing and bending across a 17 × 23 grid for Cassian and a 9 × 13 grid for each rival. The scarf follows the cloth where they touch. The belt stays on the waistcoat underneath. The simulation uses rounded shapes for body contact, so close angles can still reveal brief overlaps during recovery.

The gorge uses arcade collision volumes, an articulated rider and a procedural swing. The game builds 25 scenery sections before play. It reuses the same geometry across successive 3.2 km races. It also prepares the shaders for the main camera and water reflections while loading. The tree silhouettes are camera-facing, and the sky includes a distant image layer.

## Rider model

The [Cassian model](Cassian.glb) includes WebP textures. The game applies the riding pose, hair, clothing and motion at runtime. Use the portrait and chase cameras to inspect the character in flight.

## Local build

The two raw inputs in `source/original.glb` and `source/head.glb` came from the earlier TRELLIS 2 runs. The raw head still has damaged eyes. `portrait.py` removes the damaged regions and constructs the lids, curved eyes, hazel irises, pupils and glints. It maps the existing portrait texture to the face. `tailoring.py` and `brush.py` build clothing details and the broom. `assemble.py` combines the parts in meters, with +Y up and +Z forward. The rebuild uses only existing source files.

Run from this folder with the Hexflight npm dependencies installed, Chrome, ffmpeg and the cached Python environment available.

```sh
node fibres.mjs
uv run --offline --python 3.12 --with numpy --with trimesh --with scipy --with pillow --with pygltflib python assemble.py
node bundle.mjs
uv run --offline --python 3.12 --with numpy --with trimesh --with scipy --with pillow --with pygltflib python verify.py
node flight/test.mjs
node flight/race-test.mjs
node flight/pack-test.mjs
node flight/dive-test.mjs
node flight/dragon-test.mjs
node flight/hazard-test.mjs
node flight/route-test.mjs
node flight/entry-test.mjs
node flight/outro-test.mjs
node flight/mantle-test.mjs
LOCAL=1 node flight/smoke.mjs
node flight/endurance.mjs
node flight/audio-test.mjs
node flight/presentation-test.mjs
STEP=0.03333333333333333 node flight/frame-test.mjs
```

`verify.py` verifies the index ranges, vertex data, normals, triangle areas, eye parts, texture headers and embedded model. The presentation test checks the title, controls, race markers, attack warnings, finish and replay at desktop and mobile sizes.

The frame test runs Chrome at 1366 × 768 with a fixed simulation step and the same launch seed. It reports the median, 95th percentile, 99th percentile and maximum in that order. Frame time includes waiting for the browser. Submission time measures the work to advance and draw a frame. Use the same step and viewport for comparisons. Pause other copies of the game during a benchmark. The optional second argument after the HTML path saves per-frame measurements as JSON.

The renderer builds reusable sections of the gorge, prepares both rival meshes and warms the water and main camera shaders before Play. Each camera skips terrain and riders outside its view. The sky, gorge, water and riders share a colour curve with cooler shadows and gentler highlights. The river receives the grade after it combines reflections with its own lighting.

To regenerate the dragon, run `uv run --python 3.12 --with numpy --with trimesh --with scipy --with pillow --with pygltflib python dragon.py` here. The script calls the Three.js mesh simplifier and uses npm to run glTF Transform 4.5.1 for texture sizing and tangents. Run `node bundle.mjs` to embed the model in the offline game. Run `MOVIE=1 node flight/dragon-test.mjs` to record the preview and check both attack directions in Chrome with networking disabled.

To rebuild the spell voices, run `node scripts/voices.mjs` from the Hexflight root. To rebuild the music and flight effects, run `uv run --offline --python 3.12 --with numpy python scripts/gorge-audio.py` from the Hexflight root. The source recordings are in `audio-source/starfall`. Run `node bundle.mjs` from this folder to include the new mix in the offline game.
