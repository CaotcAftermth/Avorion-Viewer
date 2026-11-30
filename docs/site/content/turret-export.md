# Export a turret

## Open Export Turret

Choose **Export Turret** in the Turret Asset modal footer, or open it from **Showcase Export**. This reuses the Advanced Export system with turret-specific content and timing controls. Opening it pauses the simulation and captures the current pose and time; closing it resumes playback if it was playing.

| Tab | Output |
|---|---|
| **3D Model Export** | GLB, glTF, OBJ, STL, or 3MF |
| **Image & Blueprint** | Rendered still, transparent image, or blueprint |
| **Animation** | Simulation or turntable as video, GIF, or PNG sequence |
| **Rescale/Export Turret** | Resized native Avorion turret XML |

The last category used is remembered for the asset. Output files do not save the editable asset; keep an editable project separately.

## Choose pose and content

For static models, images, and turntables, choose the pose captured when export opened or **Neutral**. Include the entire turret, visible blocks, selected blocks, or a custom combination of Base, Body, and Barrel. Review the content summary before export.

Mesh outputs bake the chosen articulation and preview mounting orientation into the geometry. They do not include live weapon effects or the mounting plate/reference plane. Materials are basic geometry colors, not the full game shader. [3D model export](../model-export/) explains formats, printing, and physical units.

## Images and blueprints

Choose a rendered still, transparent turret, or blueprint in **Image & Blueprint**. Output, Content, Appearance, and Advanced organize the controls; the preview and download action remain separate from the scrolling settings.

**Customize blueprint…** opens the detailed blueprint settings. Choosing Blueprint alone does not open another modal. **Export image** or **Export blueprint** prepares and downloads the output. Refresh the preview after changing settings.

Rendered stills can include frozen weapon effects from the captured time. Effects are unavailable with Neutral pose. Rotation axes, muzzle positions, and attachment point can be included independently. A visible mounting reference is presentation geometry, not turret mesh content. Ordinary editor labels, selection gizmos, and grid overlays are excluded by default; review Advanced options if you need them.

See [Images and blueprints](../image-export/) for the shared image settings.

## Animation

Choose **Motion** first:

- **Simulation** records the tracking/firing preview and its camera behavior.
- **Turntable** rotates the captured pose for a design presentation; it does not replay tracking and firing.

For Simulation, choose format and resolution in Output, content in Content, and the range in **Timing**. The range can follow the Simulation Editor, use the full sequence, or use custom seconds. Frame rate can match the timeline or use 24, 30, or 60 fps. Speed affects output duration.

**Preview output frame** shows the first frame of the selected range without moving the live playhead. It is a composition check, not playback of the complete exported animation. Review camera transitions in the Simulation Editor before exporting. Appearance includes background, lighting, transparency where supported, target visibility, and selected guides. Advanced includes quality and metadata options.

| Format | Result |
|---|---|
| **WebM** | Silent VP8 video where the browser supports WebCodecs; no alpha |
| **GIF** | Limited-color animation with binary transparency |
| **PNG sequence** | ZIP of individual frames and sequence information; supports transparency |

MP4 and audio are not supported. Simulation output is limited to 16–4096 pixels per side, at most 60 seconds after speed adjustment, a time range within 0–300 seconds, and 256 MiB of encoded output. Simulation GIF also has a 1280-pixel side limit and a 120-million frame-pixel budget.

Turntable uses the shared image exporter: 1–20 seconds, 5–30 fps, at most 2048 pixels per side and 160 million frame-pixels. It can reduce resolution to fit its budget. Reduce duration, resolution, or frame rate if output is rejected. Use **Cancel export** to stop an active job.

![Animation export with settings beside a bounded output preview and a fixed export footer.](../assets/turret-animation-current.png)

## Rescale for Avorion

Open **Rescale/Export Turret** for a game-ready XML copy. The source must be a supported native turret XML with its original data; a generic model without that source cannot use this route.

1. Check the source size.
2. Choose the output turret size, from 0.5 to 10 in half-size steps.
3. Review the scale factor, or choose **Use source size** to reset it.
4. Choose **Export turret XML**.

The downloaded copy scales block geometry, component offsets, and muzzle coordinates together. It retains supported source metadata, including the native coaxial flag. Current preview articulation, mounting orientation, mounting references, guides, and weapon effects are not written into native XML. Source files and the library geometry are unchanged. Unsupported hierarchy edits are rejected rather than silently losing source data.

Game turret size is separate from the millimeter dimensions used for print exports.
