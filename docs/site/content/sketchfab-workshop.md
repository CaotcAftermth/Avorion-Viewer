# Share on Sketchfab and the Steam Workshop

A Steam Workshop item can show an interactive 3D model next to its screenshots. Steam embeds the model from Sketchfab. The workflow has three steps:

1. Export an OBJ from Avorion Viewer.
2. Upload it to Sketchfab.
3. Attach the Sketchfab model URL to your Workshop item.

The **Sketchfab** icon at the right of the [topbar](../topbar/) opens sketchfab.com in a new tab.

## 1. Export an OBJ

1. Open the ship you published to the Workshop. For a single turret, open it from the Turrets library and use **Export Turret > 3D Model Export** instead. See [Export a turret](../turret-export/).
2. Choose **File > Advanced Export…** and stay on **3D Model Export**.
3. Select **Blender / game asset**, then choose **OBJ** under **File format**.
4. Keep **Editable grouped mesh**, **Entire ship** and **Real scale (1 unit = 1 m)** unless you need a different result.
5. Wait for **Ready to download** and read the summary. For a ship, select **Prepare & Validate** first if the export is not prepared automatically. Then select **Download**, or **Export OBJ** in the turret exporter.

![Export Turret with OBJ selected: the Mining Laser Turret (Small) is ready to download.](../assets/obj-export-dialog.png)

The download is a ZIP containing the `.obj` model, its `.mtl` material file and export metadata. Keep the OBJ and MTL together; the MTL carries the block colors.

The export contains geometry and basic block colors. Game shading, surface textures, glow and animated effects are not included, so the Sketchfab model looks plainer than the game or the viewer. Use [Image Export](../image-export/) for Workshop screenshots that show the full appearance. See [3D Models & Print Geometry](../model-export/) for every export setting.

## 2. Upload to Sketchfab

1. Sign in at sketchfab.com and start an upload.
2. Choose the exported ZIP. Sketchfab reads the OBJ and MTL from the archive.
3. Add a title and description. Use the same name as your Workshop item so viewers can match them.
4. Adjust lighting and background in Sketchfab's 3D settings if you like, then publish the model.
5. Open the published model and copy its URL from the address bar.

![The Mining Laser Turret (Small) published on Sketchfab.](../assets/sketchfab-model-page.png)

Steam shows the model through Sketchfab's viewer, so publish it publicly rather than leaving it as a draft. Sketchfab's own upload limits and settings apply; see its help pages if an upload is rejected.

## 3. Attach the model to your Workshop item

1. In Steam, open your Workshop item.
2. In the item's owner controls, choose **Add/edit images & videos**.
3. Paste the Sketchfab URL into **Enter a Sketchfab model URL to attach**.
4. Select **Attach Sketchfab Model**, then **Back to your item**.

![The Workshop Add / Edit Images & Videos page. The Sketchfab URL field is on the right.](../assets/steam-workshop-attach-sketchfab.png)

The model appears with the item's media, marked with the Sketchfab icon. Visitors can rotate and zoom it in the page, or open it full screen.

![A Workshop item page showing the attached Sketchfab model above the item's screenshots.](../assets/steam-workshop-sketchfab-viewer.png)

## Keep the sources

Sketchfab and the Workshop page are for display. Keep the ship XML and a [Model Project](../model-project/) so you can edit and re-export later. To show changes, export a new OBJ. If you replace the file of the existing Sketchfab model, the Workshop attachment keeps working. A separate new upload gets a new URL, which you need to attach to the Workshop item again.

Sketchfab and Steam are separate services with their own accounts and terms. Their pages may change after these screenshots were taken.
