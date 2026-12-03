# Preview a turret in action

The example turret is **Mining Laser Turret (Small)**. [Download the XML](../examples/mining-laser-turret-small.xml), or visit its [Steam Workshop page](https://steamcommunity.com/sharedfiles/filedetails/?id=2849905413). Import it into Asset Library > Turrets, then double-click its tile.

## Open a turret

Double-click a turret tile in **Asset Library > Turrets**. The Turret Asset modal has its own viewport, Outliner, Properties, and **Simulation Editor** below the viewport. Editing here leaves the main ship scene independent.

For a first preview:

1. Open **Turret Studio** and choose a **Preview weapon**.
2. Choose tracking, firing, or both, and a target motion.
3. Press **Play** in the Simulation Editor header.
4. Choose a camera in **Showcase & Timeline > Camera**.
5. Choose **Export Turret** when the preview is ready.

New previews start paused with a ten-second looping interval. Custom phases, camera keys, and timed events are optional; see [Showcase cameras and timelines](../timelines/).

![Turret preview with Properties and the Simulation Editor below the viewport.](../assets/turret-preview-current.png)

## Find the Properties controls

| Tab | Purpose |
|---|---|
| **Structure** | Select, hide, or isolate Base, Body, and Barrel; edit selected block colors |
| **Pose & Mechanics** | Set pose, preview mounting orientation, and viewport guides |
| **Turret Studio** | Choose a preview weapon, behavior, target, and effects |
| **Showcase & Timeline** | Choose a camera or optionally author a sequence |
| **Showcase Export** | Review the output setup and open Export Turret |
| **Calibration & Development** | Compare reference media and calibrate effect appearance |

The tabs retain the Properties editor layout. Search finds controls across them.

## Structure and pose

Each Base, Body, and Barrel row has a selection button and the same **Hide** eye and **Isolate** icons used in the Outliner. Empty structural groups are unavailable. These groups are distinct from the ship Components library.

**Body rotation** spans 0–360°. **Barrel elevation** uses the turret's limits. **Neutral pose** smoothly returns the preview to neutral. Drag numeric fields to adjust them, or click to type. Supported pointer-lock dragging wraps the displayed cursor at the screen edge; Escape cancels the drag. If pointer lock is unavailable, ordinary dragging remains available.

**Viewport Guides** offers rotation axes, muzzle positions, and attachment point. Body rotation is magenta, elevation is gold, muzzles are cyan, and the attachment point is lime. Guides help inspect the imported rig; they do not author new pivots or muzzles. Read the status to distinguish authored muzzle positions from estimates.

## Preview a mounting orientation

In **Pose & Mechanics > Preview Mount**, choose Top, Underside, Left, Right, Front, or Rear. Add a mounting plate or reference plane if useful. The preview camera keeps a level horizon as the model changes orientation.

This changes the presentation, not the source design's game mounting data. A plate or plane is a visual reference, not part of the exported mesh. Enable **Include mount reference in exports** if you want it in visual outputs. Native XML exports retain the authored orientation. See [Export a turret](../turret-export/) for output differences.

## Use the Simulation Editor

The centered header controls jump to the start or end, step one frame, play/pause, and restart. Drag the timeline to scrub; it pauses playback. With the timeline focused, Left/Right step and Space plays or pauses. Time and Duration are shown in seconds for the simple preview.

The header's **Simulation settings** gear holds Frame, Start, End, frame rate (24, 30, or 60 fps), Speed, and Loop. Changing frame rate preserves the interval in seconds. **Use showcase range** is available for custom sequences; turn it off to choose an independent interval. Sequence markers and previous/next key-or-event controls appear when relevant.

The status reports events, projectiles, beams, hits, and muzzle information. Representative resource or burst behavior can interrupt firing; check the status before treating a stopped effect as an error.

## Choose weapon and behavior

**Preview weapon** lists 19 source-based presets alphabetically. They provide representative effects and firing behavior, not native combat parity. Choose Tracking only, Firing only, or Tracking and firing.

**Normal tracking** aims toward the demonstration target. **Coaxial · fixed aim** keeps the pose chosen in Pose & Mechanics and fires from its muzzles. It does not simulate steering a ship. The initial behavior respects imported coaxial metadata; changing the preview behavior does not rewrite the original XML flag.

Target motion can be stationary, linear, orbit, or custom. Target period sets timing; orbit radius sets orbit size. Custom **Target positions** accepts up to 100 finite native-coordinate `[X, Y, Z]` positions, for example:

```json
[[0, 5, 20], [15, 10, 20], [15, 5, 5]]
```

Base turning speed affects tracking; playback Speed is in the Simulation Editor settings. Firing Pattern supports generated, alternating, simultaneous, and burst demonstrations. Custom shots per event uses the preset when set to 0. Profile Statistics and its seed allow repeatable variations.

Family-specific controls appear only where relevant. Weapon Effects can control muzzle flashes, trails, impacts, target markers, and supported beam layers. Effects quality trades presentation detail for cost.

Projectile size, reconstructed muzzle flashes and beam core width follow the custom turret's size: 0.5 is the baseline, 1.5 gives 3× dimensions, and 10 gives 20× dimensions. This also applies after exporting and reimporting a resized native turret XML. Flash duration and beam aura width retain their separate settings.

## Save or leave

**Save asset** commits the draft to the library. **Download editable project** keeps an editable backup. **Export Turret** produces an output file; it does not replace saving the draft.

Closing a changed draft offers **Save and close**, **Discard changes**, or **Keep editing**. Keep editing leaves the modal open. Shared camera preferences are saved separately and survive discarding an asset draft.

## Preview limits

Effects, guidance, fallback muzzles, and some unit conversions are approximate. Audio, recoil, ship physics, and native damage simulation are not implemented. A convincing preview does not establish an exact match to the game.

## Effects comparison & calibration


These optional tools help you compare a demonstration with local reference media. Open **Calibration & Development** in the turret asset workspace.

### Load reference media

1. Choose a local reference image or video.
2. Use **Side by side / overlay** to choose the comparison layout.
3. Adjust **Overlay opacity** if using an overlay.
4. Align the live camera with the reference.
5. For video, adjust reference time offset and speed.

Reference media stays local to the comparison. The app does not assume a constant reference-video frame rate; stepping uses seconds.

Use Play, Pause, Restart, Previous frame, or Next frame to examine timing. The Camera Alignment panel gives numeric yaw, pitch, and scale controls.

### Read pixel measurements

Click the live comparison image to read its RGB value. Click two points to measure their pixel distance.

These measurements depend on camera alignment, image scale, exposure, and framing. Pixel distance is not a ship dimension or a weapon-range measurement.

### Adjust appearance calibration

Calibration changes effect appearance. It does not change the source weapon statistics.

Available groups cover flash duration and brightness, projectile trails, beam core and aura, contact effects, impacts, particles, lightning, and swirling layers.

You can use numeric controls or the **Calibration JSON** field:

- **Populate selected family defaults** prepares a starting configuration.
- **Apply calibration** validates and applies the JSON.
- **Reset calibration** returns to the uncalibrated appearance.
- **Export calibration** downloads a JSON copy.
- **Import calibration** loads JSON into the field; use Apply to apply it.

Save the asset to retain its appearance calibration. Invalid parameter names or out-of-range values are rejected.

Matching one reference frame does not establish that the demonstration matches native game behavior. Camera, geometry, weapon configuration, and exposure must also match for a useful comparison.
