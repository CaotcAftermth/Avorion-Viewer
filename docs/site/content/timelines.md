# Showcase cameras and timelines

## Choose a useful shot

Open **Showcase & Timeline > Camera**. A simple preview needs only a camera and the Simulation Editor's Play button.

| Camera | Use |
|---|---|
| **FreeCam** | Keep your own viewport framing; orbit, pan, and zoom with the normal controls |
| **Overview** | See the whole turret |
| **Orbit** | Move around the design |
| **Barrel Detail** | Inspect the barrel assembly |
| **Firing Side View** | See articulation and firing from the side |
| **Barrel Sight** | Look along the barrel from just above its base |
| **Rear Right** | View motion and firing from above, behind, and to the right |

FreeCam preserves the displayed shot when selected. It uses normal viewport navigation, rather than a separate flight-control scheme.

Enable **Lock preset camera** to prevent viewport navigation from replacing a preset with FreeCam. A notice in the viewport explains that mouse navigation is disabled and offers **Unlock**. Selecting a block alone does not replace the camera. With the lock off, an actual navigation drag can switch to FreeCam.

Camera information follows **Viewport Overlays > Text > General Info** and the master overlays switch. The lock notice remains visible as an interaction warning.

## Adjust and reuse presets

Open **Camera Settings** beside **View / Select** in the viewport header. Choose the preset to edit, adjust its position, yaw, pitch, lens, distance, or framing, and choose **Preview preset** to activate it. **Use current view** captures your composition; reset restores that preset's defaults. Undo and Redo apply to these adjustments.

**Camera attachment** can follow the Base, Body, or Barrel position. Attachments follow position without inheriting component rotation; preset cameras keep a level horizon. Changing attachment preserves the composition, so movement may become apparent only when the turret articulates. Barrel Sight deliberately aims along the barrel while keeping the horizon level.

Preset adjustments are shared across turrets and saved automatically in this browser. They are not draft-only asset edits: Cancel or Discard in the asset modal does not undo them. Clearing site data removes these preferences.

Showcase background and presentation lighting affect the live preview and relevant rendered outputs. Review the output preview before downloading.

![Shared preset settings with component attachment and composition controls.](../assets/turret-camera-settings-current.png)

## Customize a sequence only when needed

Choose **Customize sequence…** for phase cameras, camera keyframes, and timed events. **Use simple preview** returns to the basic controls without deleting authored phases, keys, or events.

The Simulation Editor shows phase, key, and event markers and uses the same selection as the Properties inspectors. Times and frame ranges follow its frame rate. Selecting a row or marker jumps to its start; edit timing in its inspector rather than dragging markers to retime them.

## Sequence Phases

The preset sequence has Inspection, Acquisition, Tracking, Firing, Detail, and Closing phases. Each row aligns the phase name, frame range, and seconds. Select a phase to choose its camera and whether firing, tracking, and the target marker are active.

The transition into a phase can be smooth with an adjustable duration, or a cut. Use cuts when a continuous move between very different shots would be distracting. Detail and Closing start with cuts. Review transitions during playback after changing cameras or timing.

## Camera Keyframes

1. Pause and seek to the desired time in the Simulation Editor.
2. Frame the shot in the viewport.
3. Choose **Add camera key**.
4. Seek elsewhere, compose another shot, and add another key.
5. Use **Preview camera path** and Play to review it.

Select a key to inspect its frame, anchor, and transition. Updating the selected key from the current view replaces its composition. Duplicate frames are rejected. Jumping, seeking, or resuming the path returns to the saved camera; navigating while paused lets you compose without silently overwriting a key.

| Anchor | Behavior |
|---|---|
| **World** | Keep the shot fixed in scene coordinates |
| **Follow turret position** | Follow the turret anchor's position without inheriting heading |
| **Follow target position** | Follow the demonstration target position |

Transitions to the next key are **Smooth**, **Linear**, or **Hold then cut**. Changing an anchor re-expresses the shot at that key's time; review the motion between keys afterward.

## Timed Events

Timed events control firing, tracking, and target visibility on an active camera-key path. Choose an action and **Add at playhead**, then use the selected event's inspector to adjust its frame and behavior. **Keep previous** retains the preceding value. Before an event establishes a value, the Studio settings supply it.

Editing events rebuilds simulation behavior at the current time. Keys and events can be generated from the preset sequence separately; clearing or regenerating one does not silently erase the other. Read replacement confirmations before accepting them.

## Export the result

Choose **Export Turret** from the modal footer or **Showcase Export**. Animation can use the Simulation Editor interval, full sequence, or a custom interval. See [Export a turret](../turret-export/) for formats, timing, guides, and rescaling.
