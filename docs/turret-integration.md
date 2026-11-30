# Turret integration — current reference

Reconciled with the working tree on 2026-11-30. This describes current ownership and output behavior; phase documents are historical. User instructions live in [Preview a turret](site/content/studio.md), [Cameras and timelines](site/content/timelines.md), and [Export a turret](site/content/turret-export.md).

## Placement and instances

Choose **Asset Library** from an editor-type menu. The gray **+** imports turret XML independently of the ship. Assets remain in browser-local storage.

In the viewport mode menu, choose **Select Sockets**. Only socket selection changes; block selection is retained without its highlight. Cyan rings have dark outlines, and selected sockets have a second ring. Properties > Turrets exposes socket details and an optional Show through geometry inspection toggle. Placement always requires an exposed, unoccupied socket.

Drag a turret tile onto a visible socket. A translucent preview snaps to its attachment frame. Dropping opens a size panel with Keep original size, Fit base, and Custom size. Place commits; Cancel or Escape removes the preview. The Properties Attach selected asset button provides the same workflow without dragging. Generic ship-format assets require their authored source size before scaling.

Size S uses a maximum S by S by S base envelope. Fit base computes the largest centered square inside the attachment face, rounds down to a 0.5 step, and caps at 10. Faces below 0.5 cannot use Fit base. Smaller custom sizes remain allowed, and explicit custom sizes may exceed the suggested fit. Scaling transforms geometry, pivots, and muzzle coordinates together around the attachment frame; the library asset is unchanged.

Mounted instances are saved with the ship session and include a copy of the asset. Detach, Undo attachment, and Redo attachment are available in Properties. The configured undo/redo shortcuts control attachment history while the socket viewport or Turrets properties area is active. History is session-only. Imported or replaced ships do not inherit another ship's attachments.


Mounted instances share source geometry while applying their own size and pose. The renderer supports game-style textured attachments. Supported mesh outputs include mounted/restored turret geometry; native plans without mounted instances are not automatically meshes. Placement visibility checks are not a certificate of collision clearance or native game placement validity.

Properties > Turrets provides mount/body rotation, elevation, size, pose presets, copy/paste, and source revision/update controls. The Outliner provides selection, rename, hide, and detach. Asset updates require an explicit instance update; removing a library entry leaves mounted geometry intact.

## Isolated asset workspace

`src/turrets/workspace.js` owns the parent modal and embeds `?editor=turret`. `src/app.js` exposes `assetWorkspace.configure` for that context. The child has its own scene, texture library, renderer lifecycle, layout, Outliner, and six Properties categories. It does not restore or overwrite the main ship session.

The parent footer offers Cancel, Download editable project, Export Turret, and Save asset. Dirty close offers Save and close / Discard changes / Keep editing. Cleanup and snapshot errors must not strand the modal. Shared camera preferences have separate persistence and survive draft discard.

`asset-properties.js` owns Base/Body/Barrel selection and visibility, pose, guides, and preview mounting controls. Numeric drags use `numeric-field.js` and `continuous-drag.js`; drag transactions commit once and Escape cancels. Pointer lock provides continued relative motion at screen edges; fallback uses ordinary pointer capture.

## Preview and simulation

`studio.js`, `simulation.js`, and `preview.js` own the deterministic-time simulation and renderer integration. New previews are paused, tracking and firing, with a ten-second looping interval. Simple preview is the default. Custom authoring is opt-in and retained when returning to simple preview.

`simulation-editor.js` mounts below the viewport only in the turret workspace. Its centered transport, seconds-based basic interval, optional frame controls, and settings gear share one clock with Properties. Scrubbing captures the pointer and suppresses native selection. Key/event and phase markers select the same inspector items as Properties.

Weapon presets are representative source-based profiles. Coaxial preview fixes aim at the chosen pose without simulating ship steering. Missing muzzle data uses an estimated fallback. Preview overrides do not rewrite native weapon metadata. Audio, recoil, native combat physics, and damage parity are not implemented.

`preview-mount.js` defines six cardinal mounting orientations; `mount-reference.js` supplies an optional plate/plane. The preview socket transforms articulation, targets, effects, and guides together. Reference geometry is visual-only. Preview mounting never rewrites the native XML's authored frame.

## Camera ownership and persistence

`showcase.js` defines FreeCam, Overview, Orbit, Barrel Detail, Firing Side View, Barrel Sight, and Rear Right. FreeCam preserves current framing and uses normal viewport orbit/pan/zoom. Block selection does not switch cameras. Unlocked navigation can switch a preset to FreeCam; Lock preset camera prevents that navigation and displays an operational warning.

`camera-settings-ui.js` edits a preset independently from activating it. Explicit Base/Body/Barrel attachments follow position, not component rotation; offsets use world coordinates and preset/key cameras keep a level horizon. Barrel Sight intentionally aims down the barrel. Camera-key anchors follow position without inheriting heading.

`camera-preferences.js` stores shared adjustments under `avorion-viewer.turret-camera-presets.v1`. Saved shared settings take precedence over old per-asset defaults; legacy asset settings seed only an absent shared preference. Undo/reset edits persist too. Keyframed cameras remain independent. Viewport camera information obeys overlays/Text/General Info; the camera-lock warning remains operationally visible.

`sequence-phases-ui.js` supplies selected-phase inspectors with aligned frame/time columns. `camera-keys-ui.js` supplies key and event inspectors. Phase entry can blend or cut; keys support Smooth/Linear/Hold then cut. Keys and events have separate generation and clearing operations. Timed events require an active key path; unset properties retain the preceding event or Studio fallback.

## Unified export

`export-workspace.js` adapts the shared Advanced Export dialogs. Categories are 3D Model Export, Image & Blueprint, Animation, and Rescale/Export Turret. Last category is remembered per asset; the former Avorion XML category migrates to the new label.

Opening captures pose/time and pauses playback; closing resumes prior playback. Static mesh/image/turntable poses can use captured articulation or neutral. Content filtering accepts all, visible, selected, or combined structural groups. Baked mesh snapshots preserve block IDs/colors and mounting/articulation transforms without mutating the source.

Still output may include frozen effects at the captured time. Guide options independently include axes, muzzles, and attachment point; default ordinary editor overlays are excluded. Mount references are opt-in visual output only. Mesh formats retain basic materials, not full game-shader fidelity. Native XML excludes pose, preview mounting, effects, and guides.

Simulation animation uses a bounded frame preview, independent settings scroll, fixed footer, explicit range source, and shared appearance settings. Its output-frame preview samples the selected range start without seeking the live clock. Turntable uses the shared image exporter and rotates a captured pose. Format budgets differ; see the user export chapter for limits. Ship and turret image/mesh preferences are stored separately.

`xml-export.js` clones the supported original native XML and scales geometry, component offsets, and muzzle positions by target/source size. It preserves native metadata, including coaxial, and rejects incompatible hierarchy changes. Output sizes are 0.5–10 in half steps. Generic models without supported native source cannot use this output. Print dimensions and native game size are separate concepts.

## Coverage

Weapon Coverage is a separate Properties category. It uses directional slices or spherical heatmaps, not the Studio simulation's projectile paths. Analysis uses the first authored muzzle or an estimate; mounted turrets do not obstruct one another. See [technical coverage reference](weapon-coverage.md) and the [user chapter](site/content/coverage.md).

## Validation boundary

Focused browser checks live in `tests/camera-settings.check.mjs`, `camera-preferences.check.mjs`, `preset-camera-lock.check.mjs`, `turret-shared-export.check.mjs`, `turret-export-ux.check.mjs`, and `turret-animation-layout.check.mjs`. Check each script against current controls before reusing it. The older `turret-preview.check.mjs` contains superseded UI assumptions and a previously failing equal-time rendered-frame comparison; this documentation audit does not certify frame-identical media output or native game fidelity.

For audit scope, current check results, and retained screenshot limitations, see [Documentation audit](DOCUMENTATION_AUDIT_2026-11-30.md).
