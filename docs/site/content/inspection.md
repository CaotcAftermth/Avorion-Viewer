# Select blocks and examine construction

## Select in the viewport

Choose **Object Mode** and a selection tool.

- Click a block to select it.
- Click empty space to clear the selection.
- Drag a box to select blocks whose projected centers are inside it.
- Hold **Ctrl** while dragging a box to subtract blocks.
- Press **A** to select the model, or **Alt+A** to deselect.

Box selection can pass through the ship. It is not limited to the visible front surface. Hidden blocks are excluded from box selection.

## Section View

Use **View > Section View** in a viewport header to choose an X, Y, or Z cut. Open **Section settings…** or **Scene Properties > Section View** for precise controls.

Enable the section, choose an axis, and adjust **Section position**. **Flip visible side** keeps the opposite half. **Section slab** keeps a slice centered on the position, with the chosen **Slab thickness**. Coordinates use native model units.

The viewport shows the cut plane and a square handle. Drag the handle to move the section. Turn off **Show section guides** to hide the guide. **Fill cut surfaces** uses each block's paint and base material texture, projected onto the cutting plane. Missing textures fall back to the block's paint color. **Hatch cut surfaces**, **Hatch strength**, and **Hatch spacing (pixels)** identify the artificial cut; **Cut edge and guide color** controls the outline. Separate blocks retain their contours, including overlapping blocks. Hangar cuts follow the actual shell geometry, preserving the interior passage instead of filling it. Blueprint exports retain line drawing without filled caps.

Click exposed geometry to inspect interior blocks. Images and blueprints use the active section. Blueprint line drawings show section contours. Model Projects remember section settings independently of saved camera views.

## Spatial Selection

Choose **Spatial selection** in the viewport toolbar or **Select > Spatial selection…**. The controls appear in **Scene Properties > Spatial Selection**. A floating controls window opens when the workspace has no Scene Properties editor.

Choose **Draw selection volume**, then drag across the viewport. The box initially passes through the model along the view's dominant axis. Drag the square face handles or edit the X, Y, and Z minimum and maximum values to adjust the volume. **Ctrl-drag** a face handle to move the whole box along that axis. Use **Fit volume to model** to start from the whole model. **Escape** cancels drawing or restores an unfinished handle drag.

Choose **Intersecting blocks** to include blocks whose bounds touch the box, or **Fully contained blocks** to include only blocks enclosed by it. These tests use block bounds, including the displayed pose in a turret workspace. Manually hidden and filtered thin blocks are excluded.

Use **Select blocks in volume**, **Isolate volume**, or enter a **Region name** and choose **Save volume as region**. Named regions remain available for painting and inspection. The volume is saved with the Model Project.

## Browse Ship Structure

In the Outliner, group blocks by **Block type** or **Material**. Search for a type, material, or viewer ID.

Click a row to select its blocks. Hold **Ctrl** or the platform's selection modifier to add or remove the row's selection. Double-click a row to focus its blocks.

Use the eye control to change visibility. Use the isolate control to show only that group.

Right-click a row for **Select**, **Add selection / Remove selection**, **Focus**, **Hide**, **Show**, **Isolate**, **Show Last**, and **Show all**.

**Show Last** reverses the latest recorded hide or isolate change. **Show all**, or **Unhide all**, restores the full ship's manual visibility.

## Read Object Data

Select a block, then open **Properties > Object properties > Object Data**.

The inspector shows information from the ship file, including:

- Native item index and parent reference.
- Child blocks, with links to select or frame them.
- Block type and material.
- Facing direction and up direction.
- Lower and upper coordinate bounds.
- Primary and secondary color values, when present.
- Other imported attributes and an XML excerpt.

The item's index and the block type index are different numbers. A viewer-generated ID is also different from the native item index. Use the native data when you need to identify the original file record.

Use **Show Parent** or **Show Children** in Ship Structure to follow the file's parent relationships. A parent relationship records the design structure; it is not a list of every physically touching block.

The **Copy** control copies the displayed XML excerpt. Use a full ship save to keep the complete design.

## Visibility and geometry

Hiding a block changes the display. It does not delete the block from the source ship.

The thin-block control hides blocks with any dimension below **0.01 native units**. This filter is separate from manual hiding. A block can remain absent after **Show all** if the thin-block filter excludes it.

Imported hull geometry is read-only in the main ship view. Inspection does not let you move, reshape, or add ordinary hull blocks.

## Learn block shapes with the galleries

The Help menu's **Developer** section includes **Load Block Gallery** and **Load orientation gallery · 7 × 24**. These are optional reference tools.

The Block Gallery shows block types. Select a block to see **Variants** in Object Data. Double-click a variant to open its block workspace. **Apply to gallery** copies the edited variant back to the gallery block.

The orientation gallery shows seven non-cube shapes in their 24 orientations. Press **Home** to frame it.

Opening a gallery replaces the current scene. Save your ship work first. Gallery previews do not have an original ship XML for **Export Avorion XML…**.
