# Use the asset libraries

![The Asset Library editor before importing reusable library assets.](../assets/editor-assets.png)

## Turrets and Components

<!-- inline-capture:assets-show-components-in-the-asset-library-69 -->
:::{raw} html
<figure class="section-control-image"><a class="inline-control-image" href="../assets/controls/assets-show-components-in-the-asset-library-69.png"><img class="manual-small-image" src="../assets/controls/assets-show-components-in-the-asset-library-69.png" width="164" height="50" style="height:50px;width:auto;max-width:100%;box-sizing:border-box" alt="Show components in the Asset Library control"></a><figcaption>Show components in the Asset Library</figcaption></figure>
:::
<!-- end-inline-capture -->


<!-- inline-capture:assets-show-turrets-in-the-asset-library-68 -->
:::{raw} html
<figure class="section-control-image"><a class="inline-control-image" href="../assets/controls/assets-show-turrets-in-the-asset-library-68.png"><img class="manual-small-image" src="../assets/controls/assets-show-turrets-in-the-asset-library-68.png" width="108" height="50" style="height:50px;width:auto;max-width:100%;box-sizing:border-box" alt="Show turrets in the Asset Library control"></a><figcaption>Show turrets in the Asset Library</figcaption></figure>
:::
<!-- end-inline-capture -->


An asset is a reusable imported design. A mounted copy is an instance of that design attached to a ship.

Open an **Asset Library** editor, then choose **Turrets**, **Components**, or **Fleet** in its header. These are separate libraries.

Press **Space** over a suitable non-text editing area to open the **Quick Asset Library**. It leaves the viewport available for placement. Use its close button or **Escape** to close it. The mouse wheel scrolls along the asset row when it overflows.

## Import and organize assets

### Fleet ships

Use **File > Save** in Fleet mode, or **File > Save As… > Fleet Scene…**, to download an `.avfleet` scene. **File > Open…** recognizes Fleet scenes, Model Projects, Workspace Profiles, and Avorion XML. A Fleet Scene includes each used model once, mounted parts, placement transforms, visibility, layout, and viewport settings. Opening restores the arrangement without adding its contained models to the Fleet asset library. Textures continue to come from the receiving browser’s texture library.

In the **Fleet** tab, choose **+**, then **Import XML files…**, **Import folder…**, or **From loaded model** to capture the visible model and its current paint. Enable **Exclude 0 thickness blocks on Fleet import** in the library header to omit blocks below **Preferences › Thin Block Threshold**, including mounted parts. This applies to new imports; existing assets and source models keep their blocks. Visible mounted components and posed turrets are captured as static parts. Fleet renders merged exterior meshes to reduce submitted triangles and draw calls while preserving native paint, texture coordinates, normals, transparency, and openings. Only completely covered faces at matching contact planes are removed; partial contacts and real gaps remain. This uses more geometry memory than instanced blocks on some ships. Prepared meshes are cached in this browser on first use and rebuilt when texture availability changes. Compact display records are retained for rebuilding and compatibility, without source XML, paint regions, or block editing history. Game textures use the shared texture library.

Open the **Fleet** workspace for a viewport above the Asset Library on the left, with the scene Outliner above Properties on the right. Existing customized workspaces are preserved. Alternatively, choose **Fleet Mode** in any viewport. Open the **Fleet properties** tab in Properties and set **Layout** to Linear, Grid, Formation, or Turntable and choose the number of **Slots**. Reducing Slots reassigns models from removed slots into available ones and preserves their manual offsets and rotation. The minimum slot count equals the number of placed models; Undo restores the previous assignments. Grid adds a column count. Formation has Width and Depth controls and repeats horizontal rows with alternating half-step offsets, creating a grid of square diamonds. Model bounds spacing uses the minimum shared pitch that clears the placed models, keeping the diamonds square. Empty snap points reserve no model footprint; Distance = 0 allows the tightest pair of model bounds to touch. Turntable lets you enter the requested radius and displays the effective radius and minimum needed for spacing separately. The requested value remains editable when spacing requires a larger ring. Increasing Distance expands the ring when needed; increasing Radius beyond that minimum expands it further. Turntable also adds **Facing**: Parallel or Outward from center. Outward facing points each bow away from the circle center; manual rotation remains an offset from that heading. Drag a Fleet library tile onto an empty numbered snap point. A library asset can be placed more than once; copies share geometry and materials. Occupied slots do not accept replacement drops. **Show snap points** in Fleet Properties controls their normal visibility. While dragging a Fleet asset, empty snap points appear automatically, even when hidden; after placement or cancellation, the saved visibility setting applies again.

**Model bounds** spacing sets a minimum gap between model bounds; **Center to center** sets the layout spacing between centers and permits overlap. Distances use native model units. Turntable increases its effective radius when needed to meet the spacing requirement. Bow/Center and Floor/Center align ships to their slot anchors. Empty slots use placeholder dimensions until ships are placed.

Select a whole ship to enter position offsets and X/Y/Z rotations, or drag it for positioning in the camera plane. Available snap points appear during a model drag, even when hidden in Properties. Release with the cursor over an available point, including the model’s original point, to snap into alignment; occupied points cannot be replaced. Right-click a model for Focus, Free move, Restrict to X/Y/Z, Snap to assigned point, Reset rotation, Hide, and Detach model. Snap to assigned point clears the position offset while preserving rotation; Reset rotation clears the rotation while preserving the position offset. Detach removes the placed copy and leaves its library asset available. The selected model also has X/Y/Z drag handles. Axis restrictions preserve the other coordinates, and Escape cancels a drag. Orbit and pan use the navigation mouse bindings; the wheel zooms, and **Frame fleet** fits the arrangement. Layout changes preserve manual offsets and rotations. **Reset alignment** resets one ship; **Reapply layout** resets every ship. Manual placement can override the layout's minimum gap.

Fleet has its own Undo/Redo history. The Outliner lists placed ships, synchronizes whole-ship selection with the viewport, and provides the standard Hide/Show, Isolate/Show all, and removal controls. Layout settings and the selected ship’s position offsets and rotation live in the Fleet-only Properties tab. The viewport retains its normal toolbar, navigation gizmos, shading controls, and overlays. Block editing and the Color Editor remain unavailable in Fleet mode. Switching back to Object or Paint mode restores the model tools. The Fleet library and arrangement are saved separately in this browser, and removing a library entry leaves its placed ships intact. Fleet assets do not include paint-region overrides.

### Fleet visual exports

Open **Fleet Properties > Advanced Export…** for **Image & Blueprint**. **Animation** is grayed out and unavailable in this beta release. Fleet Scene documents stay under **File > Save / Save As…**.

Choose all visible models, selected models, or the current viewport. Image exports offer PNG, WebP, and JPEG, the current camera or a fitted composition, background and resolution controls, and optional model names, snap-point numbering, scale references, grid, axes, and snap points. Automatic framing includes placed models, not empty snap points. Preview and final export use the same composition.

Blueprints reuse the single-view and combined-sheet editor. A side profile stacks models vertically in snap-point order with **Bow / Center** alignment and a minimum separation measured between model bounds. Front profiles use a horizontal showcase by default, with an optional vertical showcase. Profile comparisons use a common model heading; captured turret and component poses remain part of each model. Models retain their relative scale, and combined sheets use one scale across their views. These arrangements never change the Fleet scene.

Animations offer **Orbit camera around fleet**, **Rotate entire formation**, and **Fixed camera**. Choose GIF or MP4, resolution, duration, frame rate, background, and rotation direction. Content scope and labels follow Fleet composition in Image & Blueprint. GIF supports binary transparency and optional looping, with a limit of 2048 pixels per side and 160 million frame-pixels. Silent H.264 MP4 requires browser encoder support and even dimensions; MP4 transparency is unavailable, and looping is controlled by the video player. Animation duration is 1–60 seconds at 5–60 fps. Previews use reduced resolution and frame rate.

Exports reuse the merged Fleet geometry, including static attachments, rather than expanding each placed copy into editable blocks. Large exports may need a higher image memory budget. Cancelling or closing the dialog leaves model placement and viewport settings intact.

### Turrets and components

<!-- inline-capture:assets-area-options-70 -->
:::{raw} html
<figure class="section-control-image"><a class="inline-control-image" href="../assets/controls/assets-area-options-70.png"><img class="manual-small-image" src="../assets/controls/assets-area-options-70.png" width="54" height="50" style="height:50px;width:auto;max-width:100%;box-sizing:border-box" alt="Area options control"></a><figcaption>Area options</figcaption></figure>
:::
<!-- end-inline-capture -->


<!-- inline-capture:assets-editor-type-67 -->
:::{raw} html
<figure class="section-control-image"><a class="inline-control-image" href="../assets/controls/assets-editor-type-67.png"><img class="manual-small-image" src="../assets/controls/assets-editor-type-67.png" width="78" height="50" style="height:50px;width:auto;max-width:100%;box-sizing:border-box" alt="Editor type control"></a><figcaption>Editor type</figcaption></figure>
:::
<!-- end-inline-capture -->


Use the **+** tile to choose **Import XML files…** or **Import folder…** for the appropriate designs. Imported subfolders appear as folder tiles; use the path or Up control to navigate. Inside a folder, **Move from library…** lets you select top-level library entries and choose **Move selected** to move them into that folder. Both library and Quick Asset Library offer **Search assets**. Importing the same design can select the existing asset instead of making a duplicate.

Click a tile to select it. Double-click the tile to open its asset workspace. Double-click the name, or focus it and press **F2** or **Enter**, to rename it. Press Enter to save the name or Escape to cancel.

The component library also supplies search and folder filtering. Use **Library Files** to import or export component packs as JSON. XML designs enter through the **+** tile, not the pack importer.

**Export Shown Components** exports the current filtered list. Clear search and folder filters first when you want a pack of the entire component library.

The remove control deletes the library entry. Existing mounted copies retain their saved geometry. Keep the original design XML and available pack backups before removing assets.

## Save an asset workspace

An asset workspace is a separate editing window inside the app. Its changes remain drafts until you choose **Save asset**.

**Cancel** leaves the library asset unchanged. If you try to close a changed draft, the app can ask whether to discard it.

Editing a library asset does not automatically update every mounted copy. Inspect the instance update controls before changing an existing layout.

For turret playback, mounting previews, and output, see [Preview a turret](../studio/) and [Export a turret](../turret-export/).

## Manage the source of a mounted turret

With a turret selected, open **Properties > Turrets > Selected Turret**. The library source controls show the mounted and library revisions where available.

- **Edit library asset** opens its source design.
- **Save as new asset** makes a separate library asset from the mounted copy.
- **Update from library** previews an update to that mounted design.

Read the update summary and warnings before **Apply**. Compatible instance settings can be retained, but source changes can affect the result.

If the source is unavailable, the mounted copy remains usable. This does not restore the missing original file on disk.

## Folders & saved models


### Link or import a folder

Open **File > Asset folders…** for Textures, XML models, and Other assets. Your original files stay unchanged.

- **Link** remembers read access to a folder where the browser permits it. If access expires, use **Reconnect folders** or choose the folder again.
- **Import** reads files without keeping a folder link. You can choose it immediately; you do not need to try Link first.

Browsers can block linking folders under **AppData** or **Program Files**. For game textures, choose **Import Textures folder…** and select the game's **blocks** folder.

If you prefer a link, copy the **blocks** folder to an unrestricted location, such as `Documents/Avorion Textures/blocks`, then choose **Link Textures folder…** and select that copy.

Textures and imported XML model copies are retained in this browser. Other imported assets are available for the current session. After game files change, import the textures again, update the linked copy and link it again, or use **Refresh imported models…** for models. A folder link is not a live file watcher.

Browsers without folder-link support provide Import instead. Clearing site data can remove imported copies and remembered links; keep your original files.

![Asset folders offers Link and Import with guidance before opening a picker.](../assets/asset-folders-current.png)

### Find a ship in the model browser

After you choose an XML model folder, use its model browser to:

- Search by filename or subfolder.
- Examine block count, file size, and date.
- Mark **Favorites**.
- Reopen a file from **Recent**.

Double-click a model, or select it and press **Enter**, to open it. Large folders can take time to scan on their first use.

**Forget** stops remembering the folder. For a saved folder copy, it removes that browser copy. It does not remove the files on your disk.

### Understand where files go

Opening a file reads it into the app. Saving a ship or export produces a browser download. Find downloaded files through your browser's download list or configured download folder.

The app does not turn browser storage into a backup folder. Download the files you need before clearing site data, changing browsers, or changing devices.

## Move and find turret assets

Drag a turret tile onto a folder tile to move it there. Inside a folder, drop on Up to move it to the parent; folder-path menu entries also accept drops. Duplicate imports open a dialog with a clickable library location that clears search, opens the folder, and focuses the saved asset. Removing a turret type used by the current model asks for confirmation; mounted copies retain their saved geometry.

## Right-click actions

On **Turrets**, **Components**, or **Fleet**, right-click empty space to **Add folder…**, import XML, or import a folder. Empty folders are saved in this browser.

Right-click a folder to open it, add a subfolder, or **Delete folder (move contents up)**. Deleting a folder keeps every asset: direct contents move to the parent, and nested folders move with their contents.

Right-click a turret or component to open, rename, or remove it from the library. **Remove from folder (move up)** keeps the asset in the library and moves it to the parent folder. Removing a mounted turret from the library still requires confirmation.

If you import an existing asset, a dialog names it and shows a clickable **Asset Library / Turrets or Components / folder / asset** location. Select that location to clear the library search, open its folder, and select the existing asset. No extra copy is created.
