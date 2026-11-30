# Turret placement

Choose **Asset Library** from an editor-type menu. The gray **+** imports turret XML independently of the ship. Assets remain in browser-local storage.

In the viewport mode menu, choose **Select Sockets**. Only socket selection changes; block selection is retained without its highlight. Cyan rings have dark outlines, and selected sockets have a second ring. Properties > Turrets exposes socket details and an optional Show through geometry inspection toggle. Placement always requires an exposed, unoccupied socket.

Drag a turret tile onto a visible socket. A translucent preview snaps to its attachment frame. Dropping opens a size panel with Keep original size, Fit base, and Custom size. Place commits; Cancel or Escape removes the preview. The Properties Attach selected asset button provides the same workflow without dragging. Generic ship-format assets require their authored source size before scaling.

Size S uses a maximum S by S by S base envelope. Fit base computes the largest centered square inside the attachment face, rounds down to a 0.5 step, and caps at 10. Faces below 0.5 cannot use Fit base. Smaller custom sizes remain allowed, and explicit custom sizes may exceed the suggested fit. Scaling transforms geometry, pivots, and muzzle coordinates together around the attachment frame; the library asset is unchanged.

Mounted instances are saved with the ship session and include a copy of the asset. Detach, Undo attachment, and Redo attachment are available in Properties. The configured undo/redo shortcuts control attachment history while the socket viewport or Turrets properties area is active. History is session-only. Imported or replaced ships do not inherit another ship's attachments.

Current mounted rendering uses solid shaded block geometry. Full game-material rendering, color editing, mesh/game XML export integration, and comprehensive export parity remain future work. Existing image captures use the viewport render; no export-format completeness is claimed. Face-center visibility checks prevent placement through hull geometry but do not certify game placement rules or turret-to-hull collision clearance.

Checks: npm test; npm run build; node tests/turret-placement.check.mjs with the local server running. Browser checks use the Windows Playwright runtime path shared by existing prototype checks.

## Pose, Outliner, and library controls

Properties > Turrets includes mount rotation, body rotation, barrel elevation, and size for selected mounted turrets. Lower/Neutral/Upper presets, Reset pose, and Copy/Paste pose and size operate on the selection. Ctrl/Command or Shift clicking Outliner turret rows adds to the selection; viewport additive selection uses its configured modifier. Pose changes use the same undo history as placement and persist with the ship.

The Outliner lists mounted turrets under a ship-named Turrets section with rename, hide/show, and detach actions. Library assets support rename and delete; deleting a library asset preserves mounted copies. Reimporting identical source XML selects the existing asset instead of duplicating it.

Rendering shares merged Base/Body/Barrel geometry across copies of the same source design. Instance matrices handle pose and size. A 100-copy regression checks that only three component geometries are allocated. This verifies geometry reuse, not a hardware-independent frame-rate guarantee. Geometry still uses solid shaded colors rather than full game materials.

## Weapon Coverage

The previous direction-sector and swept-ray overlays have been superseded by target-based directional slices and a spherical heatmap. Open **Properties > Turrets > Weapon Coverage**. See [Weapon Coverage](weapon-coverage.md) for controls, geometric assumptions, implementation details, and validation.

Properties refreshes preserve scroll position. Whole workspace redraws restore scroll independently per editor area and Properties category after nested split dimensions settle. Restoration stops on new mouse, keyboard, or wheel input. Asset Library redraws retain their current scroll position too.

## Turret asset workspace

The asset modal embeds an isolated instance of the application. It uses the application's actual viewport renderer, shading and skybox, navigation controls, view cube, selection tools, searchable block Outliner, editor headers, menus, keyboard shortcuts, and split/join/swap/maximize operations. Properties is specialized for turret pose, component selection, and selected-block colors.

The embedded instance has its own scene and GPU lifecycle. It does not restore or save the main ship session or main workspace layout. Current texture blobs are copied into its texture library. Save asset commits the draft, pose, and workspace layout (including viewport camera state); Cancel discards them. The main ship scene remains independent. Closing disposes the embedded renderers and removes the document.

Browser regression: `node tests/turret-workspace-layout.check.mjs`. The test exercises real editor headers, viewport navigation widgets, Outliner search, corner grips, editor switching, pose and color edits, save/reopen, Cancel, source-asset isolation, and main-layout isolation.


The **Simulation Editor** sits below the turret viewport, shares its width, and can be resized with the normal area divider. It is offered only in turret asset workspaces. New assets open paused in Turret Studio with Tracking and firing selected and a ten-second looping interval. Saved layouts, behavior and selected Properties categories are retained.

The ordinary timeline displays seconds, current Time and Duration. Play/pause, restart, single-frame steps and start/end jumps remain centered in the header. Drag the ruler to scrub; use Left/Right to step (Shift steps ten frames), Home/End to jump, and Space to play/pause. Precise Frame, Start, End, frame rate, speed and loop controls live in the right-hand Settings gear. Changing frame rate preserves the interval in seconds. Previous/next key controls and authoring legends appear only for the relevant custom workflow. The maximum simulation time is 300 seconds. Calibration reference media uses the same clock and transport.

Structure's Base, Body and Barrel rows each provide Select, Hide/Show and Isolate; clicking an active Isolate restores all components. Pose & Mechanics provides 0–360 degree body rotation, an animated Neutral pose action, and independent rotation-axis, muzzle and attachment-point guides. The bright lime attachment cross and ring have a dark outline and remain at the mount as the body and barrels rotate. Turret cameras allow closer zoom and clipping for small assets.

Regression: `node tests/turret-simulation-editor.check.mjs` covers the actual modal, isolated main layout, save/reopen, component actions, close zoom, pose, guides, deterministic scrubbing, range playback and related Properties tabs.


Showcase & Timeline initially offers Camera and Presentation controls. FreeCam, Orbit and the existing preset shots change the camera without scheduling firing or tracking; ordinary behavior comes from Turret Studio. Only relevant camera adjustments are shown. Background and lighting apply to the preview and export.

**Customize sequence…** explicitly activates custom authoring and reveals automatic Sequence Phases, Camera Keyframes and Timed Events. **Use simple preview** returns control to ordinary behavior and camera choices. The authored showcase remains intact, including keys, events and phase overrides; simple and custom playback intervals are retained separately in the asset. Existing sequences infer their original active workflow when opened. The interface identifies custom ownership, and the ordinary Behavior control is disabled while scheduled behavior is active. Switching source participates in asset Undo/Redo.

Showcase Export defaults to Image at the current playhead or Video over the Simulation Editor interval, with resolution choices separate from file format. Video duration follows playback speed: a three-second interval at 0.5× produces a six-second video. The 60-second animation limit applies to output duration; the source interval must remain within the 300-second simulation. Advanced export settings retain GIF, PNG sequences, custom dimensions/intervals, optional output frame rate, effects quality and metadata. Existing saved output overrides are preserved and identified in the summary. Output settings are saved with the asset.

**Preview output frame** renders the current playhead through the actual export pipeline at the selected dimensions, background, transparency and target-marker settings. The preview marks itself stale when the setup changes. Editor guides and overlays are excluded; target markers default to matching the preview, with explicit include/hide overrides. Video transparency is unavailable in WebM. Export progress and cancellation remain available. Custom range playback remains temporary and does not change saved timeline settings.

The turret Properties editor retains the shared vertical icon tabs, with tooltips and accessible names. A Start here guide links inspection, simulation, camera setup and media export. New layouts give Properties more width and reduce the Outliner height; saved layouts are retained. Numeric fields in the asset editor accept typing on a single click. The viewport and Simulation Editor identify the current camera, controlling workflow and playback range. Resource diagnostics remain in the status tooltip. The modal distinguishes Save asset, Download editable project and Export image/video.

Within custom authoring, Showcase mode selects automatic sequencing or camera keys; automatic phases and timed events can control firing and tracking. Camera Keyframes and Timed Events are sibling panels. Phase, key and event edits share the asset Undo/Redo history, including generate and clear actions. Visible Undo/Redo actions are available in Properties.


### Showcase authoring inspectors

Sequence Phases shows an ordered list with aligned start/end frames and seconds, followed by one selected-phase inspector. Frame ranges are inclusive and do not overlap; seconds mark the phase boundaries. Frame edits stay between neighboring phases; the opening phase stays at frame zero. Jump to phase and Reset this phase are explicit actions. Edits rebuild the simulation at the existing playhead rather than rewinding it. Automatic sequence boundaries also appear in the Simulation Editor.

Camera Keyframes uses Add camera key, a compact list, and a selected-key inspector. New keys use World and Smooth defaults. Camera follows and Transition to next key have readable options. List rows and timeline markers share selection and jump to the same time. Adding or retiming onto an occupied display frame selects the existing key or rejects the conflict; Update selected key explicitly captures the current viewport. This does not silently create subframe duplicates. Imported legacy key timing is retained until edited.

Timed Events requires an active keyed camera path. Choose a behavior and Enable/Disable before adding. A readable event list opens one inspector with frame timing and stacked Firing, Tracking and Target marker controls. Keep previous retains the last event override; before any override, Studio settings apply. The inspector displays the resulting state. Events outside the active camera workflow are marked inactive, and their editing controls are disabled until the path is activated.

Generate and Clear actions are separate for camera keys and timed events. Replacing or clearing camera keys preserves events; replacing or clearing events preserves keys. Replacement/clearing prompts name the affected data. Shared authoring time uses the Simulation Editor frame rate, with seconds alongside it. Regression: `node tests/showcase-authoring.check.mjs`.


### Purposeful showcase cameras and transitions

The preset menu contains Overview, Orbit, Barrel Detail, Firing Side View, Barrel Sight and Rear Right. Overview offers elevated/low-angle choices. Push-in is optional motion for Overview, Orbit and Barrel Detail. Orbit exposes its starting angle and rotation in degrees; automatic phase motion uses that phase's duration. Older camera IDs are resolved to the new presets, retaining the low angle and push-in intent where applicable.

**Camera Settings**, beside View/Select in the turret viewport header, edits each preset's world X/Y/Z position offsets and camera yaw/pitch, field of view, distance scale and frame shift. Preset behavior preserves its original tracking; explicit Base, Body and Barrel attachments follow only the chosen component’s position without inheriting its rotation. All automatic cameras keep a level world horizon; preset aiming and Orbit motion remain intentional camera movement. Changing attachment rebases the offsets to preserve the current shot. Orbit retains its animation. Preview preset explicitly enters the simple preview, keeping custom authoring data. Use current view captures perspective framing, including pan, with a level horizon; Reset this preset affects only the selected preset. The controls share asset Undo/Redo and continuous numeric dragging. Camera Settings are shared across turrets in this browser and saved automatically, including Undo/Redo and preset resets. Shared values take precedence over older per-asset copies; when no shared preferences exist yet, existing asset settings seed them. These preferences persist independently of saving or discarding model edits. Asset snapshots retain a copy for portable playback, phase transitions, key generation and media export. Keyframed camera poses remain independently authored.

The camera-view label follows Viewport Overlays → Text → General Info and the master Show Overlays toggle. Rotation guides use bright magenta/gold geometry with dark outlines on shafts, rings and direction arrows.

Framing uses visible component bounds transformed through the actual attachment and turret pose. Barrel Detail frames the visible barrels and muzzles from a barrel-relative angle; Firing Side View shows the turret and nearby firing direction from its side. Barrel Sight places the camera just above the rear of the barrel geometry, looking along its aim and following yaw/elevation. Rear Right stays above, to the right and behind the mount; its conservative articulation envelope keeps the camera still while the turret moves. Neither view depends on projectile or beam lifetime. Retired Projectile Follow and Beam Overview IDs resolve to Barrel Sight and Rear Right, including saved phase overrides. Automatic Firing uses Rear Right and Detail uses Barrel Sight.

Numeric controls support dragging to adjust and clicking to type, with one Undo/Redo entry per drag. Mouse drags use relative pointer movement with a wrapping resize cursor, allowing continued adjustment past the screen edges. Release commits; Escape or losing focus cancels. Values retain their bounds, and reversing direction responds immediately at a limit. If pointer lock is unavailable, ordinary captured dragging remains usable. Timeline scrubbing suppresses native text selection. Closing a modified asset through the backdrop, Escape or Cancel opens an in-app prompt with Save and close, Discard changes and Keep editing. A failed save keeps the draft open and permits retrying; discarding disposes the editor and closes the workspace. Dialog removal runs even when renderer cleanup throws, so a failed disposer cannot leave the workspace stuck. If reading the draft fails, the close prompt still offers Discard. Cleanup errors are recorded in the application log after dismissal.

Each phase after Inspection exposes Transition into phase: Smooth blend or Cut immediately. Smooth has a duration in seconds, capped by the phase length. Blends start from the actual outgoing camera, use the shortest angular path and remain continuous across interrupted transitions. The default Detail and Closing phases use cuts, avoiding long travel into or out of effect-follow views. Camera state advances with the fixed simulation steps so seeking backward and offline export rebuild the same shots. Generated camera keys preserve cuts. The viewport lens fits the shorter dimension; composition regressions cover landscape, portrait and square aspect ratios using that convention.

Checks: `node --test tests/phase-cameras.test.mjs`; `node tests/phase-cameras.check.mjs` (six viewport compositions, transition controls, and portrait animation export).

Preview workflow regression: `node tests/turret-preview.check.mjs` covers first opening, independent camera selection, optional authoring, source Undo/Redo, saved ranges and sequence data, output previews/downloads, and matching slow-motion frame samples.

Modal regression: `node tests/turret-modal-fixes.check.mjs` covers pose dragging/typing/history, selection-free scrubbing, attachment and camera captures, backdrop/Cancel dismissal, save failure/retry and reopen.

Continuous numeric drag regression: `node tests/continuous-drag.check.mjs` covers multi-viewport movement, wrapping feedback, fine control, limits/reversal, Escape, Undo/Redo, denied-lock fallback and embedded documents.

Camera Settings regression: `node tests/camera-settings.check.mjs`; `node --test tests/camera-settings.test.mjs`. Covers attachment transforms, capture/rebase, continuous editing/history, per-preset persistence, overlay toggles and portrait export.

Close-failure regressions: `node tests/turret-close-failures.check.mjs` and `node tests/turret-close-live.check.mjs` cover failing disposal/snapshots, real camera-field editing/playback, a failing cleanup observer, reopening and main-viewer responsiveness.

Showcase & Timeline → Camera includes **Lock preset camera**. When enabled, viewport mouse/touch navigation, wheel gestures and view navigation commands cannot replace an active preset or camera path. Object selection stays available and does not pause or replace the camera. When unlocked, an actual navigation drag switches to manual control; an ordinary click does not. The setting is saved with the asset. Regression: `node tests/preset-camera-lock.check.mjs`.

Shared-camera regression: `node tests/camera-preferences.check.mjs` covers different turrets, reload persistence, stale per-asset settings, shared reset and unchanged first-preview defaults.


### Preview mounting

Pose & Mechanics → Preview Mount provides Top, Underside, Left, Right, Front and Rear placement. No custom mount rotation is exposed. The mount transform is preview-only: source geometry, attachment calibration and real ship mounts remain unchanged. Tracking targets, component transforms, muzzles, collisions and guides use the same preview socket, including in offline export. These settings are per turret and participate in asset Undo/Redo and Save/Discard; shared Camera Settings do not overwrite them.

Mount reference offers None (default), a solid mounting plate or a finite reference plane, sized from the base footprint in its attachment frame. Both rotate with the mount. References are visible independently of viewport guides, and are excluded from output unless Include mount reference in exports is enabled. Export uses the same reference geometry as the viewport. References are context for presentation, not simulated collision surfaces.

Camera attachment follows position without inheriting component rotation; camera offsets use stable world axes. Camera roll is kept at zero for presets and camera-key playback. Turret-anchored camera keys follow position without inheriting the barrel heading. Camera Settings expose yaw/pitch aiming but no roll control. Rear Right uses world-up/right directions, so changing the mount never rolls that view. Directed barrel presets still aim along the barrel with a level horizon.

Checks: `node --test tests/preview-mount.test.mjs tests/camera-settings.test.mjs tests/turret-camera-keys.test.mjs`; `node tests/preview-mount.check.mjs` covers orientation controls, undo/reopen, guides, camera horizon, reference pixels and export inclusion.


### FreeCam

Showcase & Timeline → Camera → FreeCam uses the existing viewport orbit, pan and zoom controls. Entering FreeCam keeps the current shot, including when leaving an automatic preset; it no longer restores an older viewport pose. Navigation stays available during ordinary preview playback, seeking and looping, and preset camera locking does not apply. The viewport info label identifies FreeCam. Image/video export uses the composed view, and saving the asset retains it through its viewport layout. Existing projects keep the `manual` camera ID for compatibility; FreeCam is its user-facing name, not an additional automatic preset. Authored camera paths remain available separately.

Regression: `node tests/freecam.check.mjs` covers entering from a locked preset without a jump, live navigation, seeking, preset return, actual PNG output, and save/reopen.


### Resized turret XML

Showcase Export → Turret XML provides a source-size readout, Output turret size (0.5–10 in 0.5 steps), a linear-scale summary, Use source size and Export turret XML. This is a native design download, separate from image/video resolution. The output size is saved per asset and participates in Undo/Redo. Only the downloaded document is resized; source geometry and the live preview keep their authored size.

The exporter reads a fresh copy of the original native turret XML, updates block bounds/colors from the draft, and scales geometry, base/body/barrel offsets and authored muzzle coordinates by output size / source size. It updates the root size and preserves the original hierarchy, unknown attributes/elements, version, shot color and native coaxial flag. Editor pose, preview mounting, camera preferences and preview behavior are not baked into game XML. Downloads include the selected size in the filename. Generic ship-format/generated assets without native turret frames cannot use this export. Changes to the source block/component hierarchy are rejected rather than silently dropping blocks.

### Coaxial preview behavior

Turret Studio → Behavior exposes Turret behavior: Normal tracking or Coaxial · fixed aim. Native coaxial metadata supplies the initial default. Coaxial skips automatic yaw/elevation tracking, keeps the aim set in Pose & Mechanics, and still fires from the authored muzzle frames. The modal does not steer a ship to aim a fixed weapon. Preview labels identify Fixed aim, and the explanatory note distinguishes the simulation override from the imported XML flag. Choosing a preview override does not convert the downloaded design; XML export preserves its original coaxial flag.

Checks: `node --test tests/turret-xml-export.test.mjs`; `node tests/turret-xml-export.check.mjs` covers scale-up/down native reimport, offsets/muzzles, color and unknown-metadata preservation, unchanged source, actual XML download, undo/redo/reset/reopen and coaxial firing with a fixed pose.


Showcase Export → Appearance includes independent Include rotation axes, Include muzzle positions and Include attachment point toggles for images, videos, GIFs and PNG sequences, as well as Preview output frame. They default off and are saved with the asset’s output settings. Export follows the animated pose and preview mounting; these controls do not change viewport guides or native turret XML. Other editor overlays stay excluded. Regression: `node tests/turret-export-guides.check.mjs` checks rendered guide pixels, default exclusion, viewport independence, saved settings and animated PNG sequence output.


### Shared Export Turret workflow

The turret modal footer now says **Export Turret**. That button, Showcase Export → Export Turret…, the turret File menu’s Advanced Export command, and viewport capture commands open the existing Advanced Export dialog with turret context. The Properties tab layout remains unchanged; Showcase Export is a small live summary and launcher.

The shared dialog offers **3D Model Export**, **Image & Blueprint**, **Animation** and **Avorion XML**. Model/image processing, validation, print units, turntable GIFs and blueprint customization reuse the existing export system. Simulation GIF/WebM/PNG sequences reuse the turret simulation exporter in Animation; native size-controlled XML downloads have their own category. Simulation animation is distinct from rotating a frozen pose in a turntable GIF.

Turret context controls select Current/Neutral pose and Entire/Visible/Base/Body/Barrel components. Static model snapshots bake the actual component and mounting transforms into triangle coordinates, preserving source block IDs, colors and the editable source. Static image/blueprint/turntable snapshots retain the corresponding render transforms and posed framing bounds. Pose is captured when the exporter opens; opening pauses playback and closing resumes it if it was playing. Animation uses the Simulation Editor rather than the static pose selector. XML retains its complete authored components and neutral design geometry.

Visual categories expose the independent rotation-axis, muzzle and attachment guides and an optional mounting reference. These helpers are visual output only, not extra mesh geometry. Native XML sizing remains independent of mesh dimensions and print units. Turret controls and output settings persist with the asset. The shared exporter’s existing mesh/image preferences continue to be reused.

Checks: `node --test tests/turret-shared-export.test.mjs` covers neutral/current posed snapshots, visibility/component filtering, source isolation and model encoding. `node tests/turret-shared-export.check.mjs` exercises the shared categories and actual model, blueprint, turntable, simulation animation and XML downloads.
