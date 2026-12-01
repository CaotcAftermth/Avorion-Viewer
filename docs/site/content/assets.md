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

Open an **Asset Library** editor, then choose **Turrets** or **Components** in its header. These are separate libraries.

Press **Space** over a suitable non-text editing area to open the **Quick Asset Library**. It leaves the viewport available for placement. Use its close button or **Escape** to close it. The mouse wheel scrolls along the asset row when it overflows.

## Import and organize assets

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

On either **Turrets** or **Components**, right-click empty space to **Add folder…**, import XML, or import a folder. Empty folders are saved in this browser.

Right-click a folder to open it, add a subfolder, or **Delete folder (move contents up)**. Deleting a folder keeps every asset: direct contents move to the parent, and nested folders move with their contents.

Right-click a turret or component to open, rename, or remove it from the library. **Remove from folder (move up)** keeps the asset in the library and moves it to the parent folder. Removing a mounted turret from the library still requires confirmation.

If you import an existing asset, a dialog names it and shows a clickable **Asset Library / Turrets or Components / folder / asset** location. Select that location to clear the library search, open its folder, and select the existing asset. No extra copy is created.
